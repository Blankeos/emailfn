import { join } from "node:path"
import crossws from "crossws/adapters/bun"
import chokidar from "chokidar"
import { serveStatic } from "./core/staticServe"
import { findEmailFile } from "./core/fileTree"
import { tsAdapter } from "./adapters/ts/index"
import { extractParams } from "./adapters/ts/params"
import type { ParamsSchema } from "./types"

const clients = new Set<any>()

export async function startServer(dir: string, port: number) {
  const adapter = tsAdapter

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
    ignored: /(^|[\/\\])\../,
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

          const schema: ParamsSchema = extractParams(emailPath)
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
            try {
              params[key] = JSON.parse(value)
            } catch {
              if (value === "true") params[key] = true
              else if (value === "false") params[key] = false
              else if (!Number.isNaN(Number(value))) params[key] = Number(value)
              else params[key] = value
            }
          }

          const result = await adapter.render(dir, filename, params)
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

      // Legacy: render an email → returns HTML directly (for iframe direct loads)
      if (url.pathname.startsWith("/emails/")) {
        const filename = url.pathname.slice(8).replace(/\.html$/, "")
        try {
          const params: Record<string, unknown> = {}
          for (const [key, value] of url.searchParams) {
            try {
              params[key] = JSON.parse(value)
            } catch {
              if (value === "true") params[key] = true
              else if (value === "false") params[key] = false
              else if (!Number.isNaN(Number(value))) params[key] = Number(value)
              else params[key] = value
            }
          }

          const result = await adapter.render(dir, filename, params)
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
      const distPath = join(process.cwd(), "dist")
      const staticResult = serveStatic(distPath, url.pathname)
      if (staticResult) return staticResult

      return new Response("Not found", { status: 404 })
    },
  })

  console.log(`✨ Emailfn running on http://localhost:${port}`)
  console.log(`📂 Watching: ${dir}`)
}
