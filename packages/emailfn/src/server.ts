import { existsSync, readdirSync, readFileSync, statSync } from "node:fs"
import { extname, join } from "node:path"
import crossws from "crossws/adapters/bun"
import type { AdapterName } from "./types"
import { serveStatic } from "./core/staticServe"
import { tsAdapter } from "./adapters/ts/index"
import { rustAdapter } from "./adapters/rust/index"
import type { EmailAdapter } from "./types"

const clients = new Set()

function getAdapter(name: AdapterName): EmailAdapter {
  switch (name) {
    case "ts":
      return tsAdapter
    case "rust":
      return rustAdapter
  }
}

export async function startServer(dir: string, port: number, adapterName: AdapterName = "ts") {
  const adapter = getAdapter(adapterName)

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

  Bun.serve({
    port,
    websocket: ws.websocket,
    async fetch(req) {
      const url = new URL(req.url)

      // API: list templates using adapter's scanner
      if (url.pathname.startsWith("/api/templates")) {
        const emails = adapter.scan(dir)
        return new Response(JSON.stringify(emails), {
          headers: { "Content-Type": "application/json" },
        })
      }

      // API: render an email using adapter
      if (url.pathname.startsWith("/emails/")) {
        const filename = url.pathname.slice(8).replace(/\.html$/, "")
        try {
          const params: Record<string, unknown> = {}
          for (const [key, value] of url.searchParams) {
            try {
              params[key] = JSON.parse(value)
            } catch {
              if (value === "true") {
                params[key] = true
              } else if (value === "false") {
                params[key] = false
              } else if (!Number.isNaN(Number(value))) {
                params[key] = Number(value)
              } else {
                params[key] = value
              }
            }
          }

          const result = await adapter.render(dir, filename, params)
          return new Response(result.html, {
            headers: { "Content-Type": result.contentType ?? "text/html" },
          })
        } catch (e) {
          return new Response(`Error: ${e}`, { status: 500 })
        }
      }

      // Serve static viewer files
      const distPath = join(process.cwd(), "dist")
      const staticResult = serveStatic(distPath, url.pathname)
      if (staticResult) return staticResult

      return new Response("Not found", { status: 404 })
    },
  })

  console.log(`Server running on http://localhost:${port}`)
  console.log(`Adapter: ${adapterName}`)
}
