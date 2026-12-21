import { existsSync } from "node:fs"
import { dirname, join, resolve } from "node:path"
import { fileURLToPath } from "node:url"
import chokidar from "chokidar"
import crossws from "crossws/adapters/bun"
import nodemailer from "nodemailer"
import { normalizeTemplateKey } from "./core/fileTree"
import { isRecord, jsonResponse, methodNotAllowed, readJsonObject } from "./core/http"
import { parseQueryParamValue } from "./core/params"
import { parseCreateInput, parseSendTestInput } from "./core/payloads"
import { findTemplatePath, getParamsWithDefaults } from "./core/runner"
import { serveStatic } from "./core/staticServe"
import { createTemplateFromStarter, TemplateCreateError, templateStarters } from "./core/templates"
import { isIgnoredWatchPath } from "./core/watch"
import type { EmailAdapter, ParamsSchema } from "./types"

const clients = new Set<any>()

function resolveViewerDistPath() {
  const moduleDir = dirname(fileURLToPath(import.meta.url))
  const candidates = [
    // Running the compiled binary next to the built viewer dist.
    join(dirname(process.execPath), "dist"),
    // Running from source with `bun run src/cli.ts`.
    join(dirname(moduleDir), "dist"),
    // Running the compiled binary at `packages/emailfn/emailfn` from repo root.
    join(process.cwd(), "packages/emailfn/dist"),
    // Running from the package directory.
    join(process.cwd(), "dist"),
  ]

  return candidates.find((path) => existsSync(join(path, "index.html"))) ?? candidates[0]
}

function errorMessage(error: unknown) {
  return error instanceof Error ? error.message : String(error)
}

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

  function findTemplate(template: string) {
    return findTemplatePath(dir, adapter, template)
  }

  const viewerDistPath = options.viewerDistPath ?? resolveViewerDistPath()

  await new Promise<void>((resolveReady) => {
    watcher.once("ready", () => resolveReady())
  })

  const server = Bun.serve({
    port,
    hostname: "127.0.0.1",
    websocket: ws.websocket,
    async fetch(req, server) {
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
            canCreateTemplates: adapter.name === "ts",
            starters: templateStarters,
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
            return jsonResponse({ error: errorMessage(e) }, 500)
          }
        }

        // API: render an email → returns JSON { html } or { error }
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
            const paramsWithDefaults = await getParamsWithDefaults(dir, adapter, template, params)
            const result = await adapter.render(dir, template, paramsWithDefaults)
            return jsonResponse({
              html: result.html,
              contentType: result.contentType ?? "text/html",
            })
          } catch (e) {
            return jsonResponse({ error: errorMessage(e) }, 500)
          }
        }

        // API: create a new TypeScript template from a starter
        if (url.pathname === "/api/create") {
          if (req.method !== "POST") return methodNotAllowed(req.method, ["POST"])

          if (adapter.name !== "ts") {
            return jsonResponse(
              {
                error:
                  "Creating templates from the viewer is only available for the TypeScript adapter.",
              },
              400
            )
          }

          const parsed = await readJsonObject(req)
          if (!parsed.ok) return parsed.response
          const input = parseCreateInput(parsed.body)
          if (!input.ok) return jsonResponse({ error: input.error }, 400)

          try {
            const created = createTemplateFromStarter(dir, input.value.name, input.value.starter)
            return jsonResponse({ template: created.template }, 201)
          } catch (e) {
            if (e instanceof TemplateCreateError) {
              return jsonResponse({ error: e.message, code: e.code }, e.status)
            }
            return jsonResponse({ error: errorMessage(e) }, 500)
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
            const paramsWithDefaults = await getParamsWithDefaults(dir, adapter, template, params)
            const result = await adapter.render(dir, template, paramsWithDefaults)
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
              subject: subject || `Test email: ${templateName}`,
              html: result.html,
            })

            const previewUrl = nodemailer.getTestMessageUrl(info)

            return jsonResponse({
              messageId: info.messageId,
              previewUrl: previewUrl || null,
              etherealUser: testAccount.user,
            })
          } catch (e) {
            return jsonResponse({ error: errorMessage(e) }, 500)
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

          const paramsWithDefaults = await getParamsWithDefaults(dir, adapter, filename, params)
          const result = await adapter.render(dir, filename, paramsWithDefaults)
          return new Response(result.html, {
            headers: { "Content-Type": result.contentType ?? "text/html" },
          })
        } catch (e) {
          return new Response(
            `<pre style="font-family: ui-monospace, monospace; padding: 20px; white-space: pre-wrap;">Error: ${escapeHtml(errorMessage(e))}</pre>`,
            {
              status: 500,
              headers: { "Content-Type": "text/html" },
            }
          )
        }
      }

      // Serve static viewer files
      const staticResult = serveStatic(viewerDistPath, url.pathname)
      if (staticResult) return staticResult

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
