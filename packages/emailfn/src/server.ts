import { realpathSync } from "node:fs"
import { dirname, resolve } from "node:path"
import { fileURLToPath } from "node:url"
import chokidar from "chokidar"
import crossws from "crossws/adapters/bun"
import nodemailer from "nodemailer"
import { embeddedViewer } from "./core/embeddedViewer"
import { describeError } from "./core/errors"
import { isInsideDir, normalizeTemplateKey } from "./core/fileTree"
import {
  isCrossOrigin,
  isRecord,
  jsonResponse,
  methodNotAllowed,
  readJsonObject,
} from "./core/http"
import { parseQueryParamValue } from "./core/params"
import { parseCreateInput, parseSendTestInput } from "./core/payloads"
import { findTemplatePath, getParamsWithDefaults } from "./core/runner"
import { serveEmbedded, serveStatic } from "./core/staticServe"
import { createTemplateFromStarter, startersFor, TemplateCreateError } from "./core/templates"
import { isIgnoredWatchPath } from "./core/watch"
import type { EmailAdapter, ParamsSchema } from "./types"

/** The viewer built by Vite, next to `src/` in the repo and in the npm package. */
const DEFAULT_VIEWER_DIST = resolve(dirname(fileURLToPath(import.meta.url)), "../dist")

function escapeHtml(value: string) {
  return value
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
}

export type RunningServer = {
  server: ReturnType<typeof Bun.serve>
  port: number
  stop: () => Promise<void>
}

export type StartServerOptions = {
  /** Override the built viewer directory (useful for tests and custom embeddings). */
  viewerDistPath?: string
}

export async function startServer(
  dir: string,
  port: number,
  adapter: EmailAdapter,
  options: StartServerOptions = {}
): Promise<RunningServer> {
  const clients = new Set<any>()
  const ws = crossws({
    hooks: {
      open(peer) {
        clients.add(peer)
      },
      close(peer) {
        clients.delete(peer)
      },
    },
  })

  // Watch for file changes → debounced HMR reload so editors that write twice do not spam clients.
  const watcher = chokidar.watch(dir, {
    ignored: (path: string) => isIgnoredWatchPath(resolve(dir), path),
    ignoreInitial: true,
    persistent: true,
  })

  let reloadTimer: ReturnType<typeof setTimeout> | null = null
  function scheduleReload() {
    if (reloadTimer) clearTimeout(reloadTimer)
    reloadTimer = setTimeout(() => broadcast("reload"), 60)
  }
  const watcherRoot = resolve(dir)
  const watcherRealRoot = realpathSync(dir)
  const watchedOutside = new Set<string>()
  const onWatchEvent = (path: string) => {
    // Chokidar can emit events for the watched root itself when ignored dotfiles change.
    if (resolve(path) === watcherRoot || isIgnoredWatchPath(watcherRoot, path)) return
    scheduleReload()
  }
  watcher.on("change", onWatchEvent)
  watcher.on("add", onWatchEvent)
  watcher.on("unlink", onWatchEvent)
  watcher.on("addDir", onWatchEvent)
  watcher.on("unlinkDir", onWatchEvent)

  function broadcast(msg: string) {
    for (const client of clients) {
      try {
        client.send(msg)
      } catch {
        clients.delete(client)
      }
    }
  }

  /** Render with defaults applied, then watch any imported files that live outside `dir`. */
  async function renderTemplate(template: string, params: Record<string, unknown>) {
    try {
      const paramsWithDefaults = await getParamsWithDefaults(dir, adapter, template, params)
      return await adapter.render(dir, template, paramsWithDefaults)
    } finally {
      for (const path of adapter.loadedFiles?.() ?? []) {
        if (watchedOutside.has(path) || isInsideDir(watcherRealRoot, path)) continue
        watchedOutside.add(path)
        watcher.add(path)
      }
    }
  }

  function findTemplate(template: string) {
    return findTemplatePath(dir, adapter, template)
  }

  const viewerDistPath = options.viewerDistPath ?? DEFAULT_VIEWER_DIST

  await new Promise<void>((resolveReady) => {
    watcher.once("ready", () => resolveReady())
  })

  const server = Bun.serve({
    port,
    hostname: "127.0.0.1",
    websocket: ws.websocket,
    async fetch(req, server) {
      if (isCrossOrigin(req)) {
        return jsonResponse({ error: "Cross-origin requests are not allowed" }, 403)
      }

      // Complete the WebSocket upgrade for live reload clients.
      if (req.headers.get("upgrade")?.toLowerCase() === "websocket") {
        return ws.handleUpgrade(req, server)
      }

      const url = new URL(req.url)

      if (url.pathname === "/api" || url.pathname.startsWith("/api/")) {
        // API: server + adapter info
        if (url.pathname === "/api/info") {
          if (req.method !== "GET") return methodNotAllowed(req.method, ["GET"])
          return jsonResponse({
            adapter: adapter.name,
            extensions: adapter.extensions,
            canCreateTemplates: true,
            starters: startersFor(adapter),
          })
        }

        // API: list templates
        if (url.pathname === "/api/templates") {
          if (req.method !== "GET") return methodNotAllowed(req.method, ["GET"])
          return jsonResponse(adapter.scan(dir))
        }

        // API: get param schema for a template
        if (url.pathname === "/api/params") {
          if (req.method !== "GET") return methodNotAllowed(req.method, ["GET"])
          const template = url.searchParams.get("template")
          if (!template) {
            return jsonResponse({ error: "Missing ?template= param" }, 400)
          }

          try {
            const emailPath = findTemplate(template)

            if (!emailPath) {
              return jsonResponse(
                { error: `Template "${normalizeTemplateKey(template)}" not found` },
                404
              )
            }

            const schema: ParamsSchema = (await adapter.extractParams?.(emailPath)) ?? {}
            return jsonResponse(schema)
          } catch (e) {
            return jsonResponse({ error: describeError(e, dir) }, 500)
          }
        }

        // API: render an email → returns JSON { html, subject?, text?, errors? } or { error }
        if (url.pathname === "/api/render") {
          if (req.method !== "GET" && req.method !== "POST") {
            return methodNotAllowed(req.method, ["GET", "POST"])
          }

          let template: string | null = null
          let params: Record<string, unknown> = {}

          if (req.method === "POST") {
            const parsed = await readJsonObject(req)
            if (!parsed.ok) return parsed.response
            const body = parsed.body
            template = typeof body.template === "string" ? body.template : null
            if (body.params !== undefined) {
              if (!isRecord(body.params)) {
                return jsonResponse({ error: "params must be an object" }, 400)
              }
              params = body.params
            }
          } else {
            template = url.searchParams.get("template")
            for (const [key, value] of url.searchParams) {
              if (key === "template" || key === "r") continue
              params[key] = parseQueryParamValue(value)
            }
          }

          if (!template) {
            return jsonResponse({ error: "Missing template" }, 400)
          }

          if (!findTemplate(template)) {
            return jsonResponse(
              { error: `Template "${normalizeTemplateKey(template)}" not found` },
              404
            )
          }

          try {
            const result = await renderTemplate(template, params)
            return jsonResponse({
              html: result.html,
              contentType: result.contentType ?? "text/html",
              subject: result.subject,
              text: result.text,
              errors: result.errors && {
                subject: result.errors.subject && describeError(result.errors.subject, dir),
                text: result.errors.text && describeError(result.errors.text, dir),
              },
            })
          } catch (e) {
            return jsonResponse({ error: describeError(e, dir) }, 500)
          }
        }

        // API: create a new template from a starter
        if (url.pathname === "/api/create") {
          if (req.method !== "POST") return methodNotAllowed(req.method, ["POST"])

          const parsed = await readJsonObject(req)
          if (!parsed.ok) return parsed.response
          const input = parseCreateInput(parsed.body)
          if (!input.ok) return jsonResponse({ error: input.error }, 400)

          try {
            const created = createTemplateFromStarter(
              dir,
              input.value.name,
              input.value.starter,
              adapter
            )
            return jsonResponse({ template: created.template }, 201)
          } catch (e) {
            if (e instanceof TemplateCreateError) {
              return jsonResponse({ error: e.message, code: e.code }, e.status)
            }
            return jsonResponse({ error: describeError(e, dir) }, 500)
          }
        }

        // API: send a rendered test email through a zero-config Ethereal inbox
        if (url.pathname === "/api/send-test") {
          if (req.method !== "POST") return methodNotAllowed(req.method, ["POST"])

          const parsed = await readJsonObject(req)
          if (!parsed.ok) return parsed.response
          const input = parseSendTestInput(parsed.body)
          if (!input.ok) return jsonResponse({ error: input.error }, 400)

          const { template, to, subject, params } = input.value
          if (!findTemplate(template)) {
            return jsonResponse({ error: `Template "${template}" not found` }, 404)
          }

          try {
            const result = await renderTemplate(template, params)
            if (result.errors?.text) throw result.errors.text
            if (!subject && result.errors?.subject) throw result.errors.subject
            const testAccount = await nodemailer.createTestAccount()
            const transporter = nodemailer.createTransport({
              host: testAccount.smtp.host,
              port: testAccount.smtp.port,
              secure: testAccount.smtp.secure,
              auth: {
                user: testAccount.user,
                pass: testAccount.pass,
              },
            })

            const templateName = normalizeTemplateKey(template).split("/").pop()
            const info = await transporter.sendMail({
              from: `emailfn <${testAccount.user}>`,
              to,
              subject: subject || result.subject || `Test email: ${templateName}`,
              html: result.html,
              text: result.text,
            })

            const previewUrl = nodemailer.getTestMessageUrl(info)

            return jsonResponse({
              messageId: info.messageId,
              previewUrl: previewUrl || null,
              etherealUser: testAccount.user,
            })
          } catch (e) {
            return jsonResponse({ error: describeError(e, dir) }, 500)
          }
        }

        return jsonResponse({ error: "Not found" }, 404)
      }

      // Legacy: render an email → returns HTML directly (for iframe direct loads)
      if (url.pathname.startsWith("/emails/")) {
        let filename: string
        try {
          filename = decodeURIComponent(url.pathname.slice(8)).replace(/\.html$/, "")
        } catch {
          return new Response("Invalid template path", {
            status: 400,
            headers: { "Content-Type": "text/plain" },
          })
        }

        try {
          const emailPath = findTemplate(filename)
          if (!emailPath) {
            return new Response(
              `<pre style="font-family: ui-monospace, monospace; padding: 20px; white-space: pre-wrap;">Template "${escapeHtml(filename)}" not found</pre>`,
              { status: 404, headers: { "Content-Type": "text/html" } }
            )
          }

          const params: Record<string, unknown> = {}
          for (const [key, value] of url.searchParams) {
            params[key] = parseQueryParamValue(value)
          }

          const result = await renderTemplate(filename, params)
          return new Response(result.html, {
            headers: { "Content-Type": result.contentType ?? "text/html" },
          })
        } catch (e) {
          return new Response(
            `<pre style="font-family: ui-monospace, monospace; padding: 20px; white-space: pre-wrap;">Error: ${escapeHtml(describeError(e, dir))}</pre>`,
            {
              status: 500,
              headers: { "Content-Type": "text/html" },
            }
          )
        }
      }

      // Serve static viewer files
      const viewerFile =
        serveStatic(viewerDistPath, url.pathname) ?? serveEmbedded(embeddedViewer, url.pathname)
      if (viewerFile) return viewerFile
      if (url.pathname === "/") {
        return new Response(
          "The viewer is not built yet. Run: bun run --filter emailfn build:vite",
          {
            status: 404,
          }
        )
      }

      return new Response("Not found", { status: 404 })
    },
  })

  console.log(`✨ Emailfn running on http://localhost:${server.port}`)
  console.log(`📂 Watching: ${dir}`)
  console.log(`🔌 Adapter: ${adapter.name}`)

  async function stop() {
    if (reloadTimer) clearTimeout(reloadTimer)
    await watcher.close()
    server.stop(true)
  }

  return { server, port: server.port ?? port, stop }
}
