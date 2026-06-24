import { existsSync } from "node:fs"
import { dirname, join } from "node:path"
import { fileURLToPath } from "node:url"
import chokidar from "chokidar"
import crossws from "crossws/adapters/bun"
import nodemailer from "nodemailer"
import { findEmailFile } from "./core/fileTree"
import { applyDefaults } from "./core/params"
import { serveStatic } from "./core/staticServe"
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

function getParamsWithDefaults(
  dir: string,
  adapter: EmailAdapter,
  filename: string,
  params: Record<string, unknown>
) {
  if (!adapter.extractParams) return params
  const emailPath = findEmailFile(dir, filename, adapter.extensions)
  if (!emailPath) return params
  return applyDefaults(adapter.extractParams(emailPath), params)
}

function parseQueryParamValue(value: string): unknown {
  if (value === "") return ""

  try {
    return JSON.parse(value)
  } catch {
    if (value === "true") return true
    if (value === "false") return false
    if (/^-?\d+(?:\.\d+)?$/.test(value)) return Number(value)
    return value
  }
}

const viewerDistPath = resolveViewerDistPath()

export async function startServer(dir: string, port: number, adapter: EmailAdapter) {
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

  // Watch for file changes → HMR reload
  const watcher = chokidar.watch(dir, {
    ignored: /(^|[/\\])\../,
    persistent: true,
  })
  watcher.on("change", () => broadcast("reload"))
  watcher.on("add", () => broadcast("reload"))
  watcher.on("unlink", () => broadcast("reload"))

  function broadcast(msg: string) {
    for (const client of clients) {
      try {
        client.send(msg)
      } catch {
        clients.delete(client)
      }
    }
  }

  Bun.serve({
    port,
    websocket: ws.websocket,
    async fetch(req) {
      const url = new URL(req.url)

      // API: list templates
      if (url.pathname === "/api/templates") {
        const emails = adapter.scan(dir)
        return new Response(JSON.stringify(emails), {
          headers: { "Content-Type": "application/json" },
        })
      }

      // API: get param schema for a template
      if (url.pathname === "/api/params") {
        const template = url.searchParams.get("template")
        if (!template) {
          return new Response(JSON.stringify({ error: "Missing ?template= param" }), {
            status: 400,
            headers: { "Content-Type": "application/json" },
          })
        }

        try {
          const emailPath = findEmailFile(dir, template, adapter.extensions)

          if (!emailPath) {
            return new Response(JSON.stringify({ error: `Template "${template}" not found` }), {
              status: 404,
              headers: { "Content-Type": "application/json" },
            })
          }

          const schema: ParamsSchema = adapter.extractParams?.(emailPath) ?? {}
          return new Response(JSON.stringify(schema), {
            headers: { "Content-Type": "application/json" },
          })
        } catch (e) {
          return new Response(JSON.stringify({ error: String(e) }), {
            status: 500,
            headers: { "Content-Type": "application/json" },
          })
        }
      }

      // API: render an email → returns JSON { html } or { error }
      if (url.pathname === "/api/render") {
        const filename = url.searchParams.get("template")
        if (!filename) {
          return new Response(JSON.stringify({ error: "Missing ?template= param" }), {
            status: 400,
            headers: { "Content-Type": "application/json" },
          })
        }

        try {
          const params: Record<string, unknown> = {}
          for (const [key, value] of url.searchParams) {
            if (key === "template" || key === "r") continue
            params[key] = parseQueryParamValue(value)
          }

          const paramsWithDefaults = getParamsWithDefaults(dir, adapter, filename, params)
          const result = await adapter.render(dir, filename, paramsWithDefaults)
          return new Response(JSON.stringify({ html: result.html }), {
            headers: { "Content-Type": "application/json" },
          })
        } catch (e) {
          return new Response(JSON.stringify({ error: String(e) }), {
            status: 500,
            headers: { "Content-Type": "application/json" },
          })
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

          const to = body.to?.trim() || "preview@example.com"

          if (!to.includes("@")) {
            return jsonResponse({ error: "Enter a valid recipient email" }, 400)
          }

          const paramsWithDefaults = getParamsWithDefaults(dir, adapter, body.template, body.params ?? {})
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

          const info = await transporter.sendMail({
            from: `emailfn <${testAccount.user}>`,
            to,
            subject: body.subject?.trim() || `Test email: ${body.template}`,
            html: result.html,
          })

          const previewUrl = nodemailer.getTestMessageUrl(info)

          return jsonResponse({
            messageId: info.messageId,
            previewUrl,
            etherealUser: testAccount.user,
          })
        } catch (e) {
          return jsonResponse({ error: String(e) }, 500)
        }
      }

      // Legacy: render an email → returns HTML directly (for iframe direct loads)
      if (url.pathname.startsWith("/emails/")) {
        const filename = url.pathname.slice(8).replace(/\.html$/, "")
        try {
          const params: Record<string, unknown> = {}
          for (const [key, value] of url.searchParams) {
            params[key] = parseQueryParamValue(value)
          }

          const paramsWithDefaults = getParamsWithDefaults(dir, adapter, filename, params)
          const result = await adapter.render(dir, filename, paramsWithDefaults)
          return new Response(result.html, {
            headers: { "Content-Type": result.contentType ?? "text/html" },
          })
        } catch (e) {
          return new Response(`<pre>Error: ${e}</pre>`, {
            status: 500,
            headers: { "Content-Type": "text/html" },
          })
        }
      }

      // Serve static viewer files
      const staticResult = serveStatic(viewerDistPath, url.pathname)
      if (staticResult) return staticResult

      return new Response("Not found", { status: 404 })
    },
  })

  console.log(`✨ Emailfn running on http://localhost:${port}`)
  console.log(`📂 Watching: ${dir}`)
  console.log(`🔌 Adapter: ${adapter.name}`)
}

function jsonResponse(data: unknown, status = 200) {
  return new Response(JSON.stringify(data), {
    status,
    headers: { "Content-Type": "application/json" },
  })
}

function parseQueryParamValue(value: string): unknown {
  if (value === "") return ""

  try {
    return JSON.parse(value)
  } catch {
    if (value === "true") return true
    if (value === "false") return false
    if (!Number.isNaN(Number(value))) return Number(value)
    return value
  }
}

function getParamsWithDefaults(
  dir: string,
  adapter: EmailAdapter,
  filename: string,
  params: Record<string, unknown>
) {
  if (!adapter.extractParams) return params
  const emailPath = findEmailFile(dir, filename, adapter.extensions)
  if (!emailPath) return params
  return applyDefaults(adapter.extractParams(emailPath), params)
}
