import { existsSync } from "node:fs"
import { dirname, join } from "node:path"
import { fileURLToPath } from "node:url"
import chokidar from "chokidar"
import crossws from "crossws/adapters/bun"
import nodemailer from "nodemailer"
import { findEmailFile, normalizeTemplateKey } from "./core/fileTree"
import { applyDefaults } from "./core/params"
import { serveStatic } from "./core/staticServe"
import { createTemplateFromStarter, TemplateCreateError, templateStarters } from "./core/templates"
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

function jsonResponse(data: unknown, status = 200) {
  return new Response(JSON.stringify(data), {
    status,
    headers: {
      "Content-Type": "application/json",
      "Cache-Control": "no-store",
    },
  })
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

async function getParamsWithDefaults(
  dir: string,
  adapter: EmailAdapter,
  filename: string,
  params: Record<string, unknown>
) {
  if (!adapter.extractParams) return params
  const emailPath = findEmailFile(dir, filename, adapter.extensions)
  if (!emailPath) return params
  return applyDefaults(await adapter.extractParams(emailPath), params)
}

function parseQueryParamValue(value: string): unknown {
  if (value === "") return ""
  if (value === "true") return true
  if (value === "false") return false
  if (/^-?(?:0|[1-9]\d*)(?:\.\d+)?$/.test(value)) return Number(value)
  if (
    (value.startsWith("{") && value.endsWith("}")) ||
    (value.startsWith("[") && value.endsWith("]"))
  ) {
    try {
      return JSON.parse(value)
    } catch {
      return value
    }
  }
  return value
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value)
}

export type RunningServer = {
  server: ReturnType<typeof Bun.serve>
  port: number
  stop: () => Promise<void>
}

export async function startServer(
  dir: string,
  port: number,
  adapter: EmailAdapter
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
    ignored: /(^|[/\\])\./,
    ignoreInitial: true,
    persistent: true,
  })

  let reloadTimer: ReturnType<typeof setTimeout> | null = null
  function scheduleReload() {
    if (reloadTimer) clearTimeout(reloadTimer)
    reloadTimer = setTimeout(() => broadcast("reload"), 60)
  }
  watcher.on("change", scheduleReload)
  watcher.on("add", scheduleReload)
  watcher.on("unlink", scheduleReload)
  watcher.on("addDir", scheduleReload)
  watcher.on("unlinkDir", scheduleReload)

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
    return findEmailFile(dir, template, adapter.extensions)
  }

  const viewerDistPath = resolveViewerDistPath()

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

      // API: server + adapter info
      if (url.pathname === "/api/info") {
        return jsonResponse({
          adapter: adapter.name,
          extensions: adapter.extensions,
          canCreateTemplates: adapter.name === "ts",
          starters: templateStarters,
        })
      }

      // API: list templates
      if (url.pathname === "/api/templates") {
        return jsonResponse(adapter.scan(dir))
      }

      // API: get param schema for a template
      if (url.pathname === "/api/params") {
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
        let template: string | null = null
        let params: Record<string, unknown> = {}

        try {
          if (req.method === "POST") {
            const body = (await req.json()) as { template?: unknown; params?: unknown }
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

          const paramsWithDefaults = await getParamsWithDefaults(dir, adapter, template, params)
          const result = await adapter.render(dir, template, paramsWithDefaults)
          return jsonResponse({ html: result.html, contentType: result.contentType ?? "text/html" })
        } catch (e) {
          return jsonResponse({ error: errorMessage(e) }, 500)
        }
      }

      // API: create a new TypeScript template from a starter
      if (url.pathname === "/api/create" && req.method === "POST") {
        if (adapter.name !== "ts") {
          return jsonResponse(
            {
              error:
                "Creating templates from the viewer is only available for the TypeScript adapter.",
            },
            400
          )
        }

        try {
          const body = (await req.json()) as { name?: unknown; starter?: unknown }
          if (typeof body.name !== "string") {
            return jsonResponse({ error: "Missing template name" }, 400)
          }
          const starter = typeof body.starter === "string" ? body.starter : "welcome"
          const created = createTemplateFromStarter(dir, body.name, starter)
          return jsonResponse({ template: created.template }, 201)
        } catch (e) {
          if (e instanceof TemplateCreateError) {
            return jsonResponse({ error: e.message, code: e.code }, e.status)
          }
          return jsonResponse({ error: errorMessage(e) }, 500)
        }
      }

      // API: send a rendered test email through a zero-config Ethereal inbox
      if (url.pathname === "/api/send-test" && req.method === "POST") {
        try {
          const body = (await req.json()) as {
            template?: string
            to?: string
            subject?: string
            params?: Record<string, unknown>
          }

          if (!body.template) {
            return jsonResponse({ error: "Missing template" }, 400)
          }
          if (!findTemplate(body.template)) {
            return jsonResponse({ error: `Template "${body.template}" not found` }, 404)
          }

          const to = body.to?.trim() || "preview@example.com"

          if (!to.includes("@")) {
            return jsonResponse({ error: "Enter a valid recipient email" }, 400)
          }

          const paramsWithDefaults = await getParamsWithDefaults(
            dir,
            adapter,
            body.template,
            body.params ?? {}
          )
          const result = await adapter.render(dir, body.template, paramsWithDefaults)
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

          const templateName = normalizeTemplateKey(body.template).split("/").pop()
          const info = await transporter.sendMail({
            from: `emailfn <${testAccount.user}>`,
            to,
            subject: body.subject?.trim() || `Test email: ${templateName}`,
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
