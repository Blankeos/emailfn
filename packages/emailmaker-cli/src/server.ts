import { existsSync, readdirSync, readFileSync, statSync } from "node:fs"
import { extname, join } from "node:path"
import crossws from "crossws/adapters/bun"
import type { FileNode } from "./types"
import { loadModule } from "./utils/moduleCache"

const clients = new Set()

export async function startServer(dir: string, port: number) {
  const ws = crossws({
    hooks: {
      open(peer) {
        clients.add(peer)
      },
      close(peer) {
        clients.delete(peer)
      },
      message(_peer, _event) {
        // handle messages if needed
      },
    },
  })

  Bun.serve({
    port,
    websocket: ws.websocket,
    async fetch(req, _server) {
      const url = new URL(req.url)

      if (url.pathname.startsWith("/api/templates")) {
        const emails = getEmailFiles(dir)
        return new Response(JSON.stringify(emails), {
          headers: { "Content-Type": "application/json" },
        })
      }

      if (url.pathname.startsWith("/emails/")) {
        const filename = url.pathname.slice(8).replace(/\.html$/, "")
        try {
          const emailPath = findEmailFile(dir, filename)
          if (!emailPath) {
            return new Response("Template not found", { status: 404 })
          }
          const mod = await loadModule(emailPath)

          const params: Record<string, any> = {}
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

          const html = typeof mod.default === "function" ? await mod.default(params) : mod.default
          return new Response(html, {
            headers: { "Content-Type": "text/html" },
          })
        } catch (e) {
          return new Response(`Error: ${e}`, { status: 500 })
        }
      }

      // Serve static files from dist directory
      const distPath = join(process.cwd(), "dist")
      let filePath = join(distPath, url.pathname === "/" ? "index.html" : url.pathname)

      if (!existsSync(filePath)) {
        // Fallback to index.html for SPA routing
        filePath = join(distPath, "index.html")
      }

      if (existsSync(filePath)) {
        const content = readFileSync(filePath)
        let contentType = "text/html"
        if (filePath.endsWith(".js")) contentType = "application/javascript"
        else if (filePath.endsWith(".css")) contentType = "text/css"
        else if (filePath.endsWith(".json")) contentType = "application/json"
        else if (filePath.endsWith(".png")) contentType = "image/png"
        else if (filePath.endsWith(".jpg") || filePath.endsWith(".jpeg")) contentType = "image/jpeg"
        else if (filePath.endsWith(".svg")) contentType = "image/svg+xml"
        return new Response(content, {
          headers: { "Content-Type": contentType },
        })
      } else {
        return new Response("Not found", { status: 404 })
      }
    },
  })

  console.log(`Server running on http://localhost:${port}`)
}

function getEmailFiles(dir: string): FileNode[] {
  function scan(path: string): FileNode[] {
    const items = readdirSync(path)
    const nodes: FileNode[] = []

    for (const item of items) {
      const fullPath = join(path, item)
      const stat = statSync(fullPath)

      if (stat.isDirectory()) {
        const children = scan(fullPath)
        if (children.length > 0) {
          nodes.push({
            name: item,
            path: `/${item}`,
            type: "folder",
            children,
          })
        }
      } else if (extname(item) === ".js" || extname(item) === ".ts") {
        const noExtName = item.replace(/\.(js|ts)$/, "")
        nodes.push({
          name: noExtName,
          path: `/${noExtName}`,
          type: "file",
        })
      }
    }

    return nodes
  }

  return scan(dir)
}

function findEmailFile(dir: string, filename: string): string | null {
  function scan(path: string): string | null {
    const items = readdirSync(path)
    for (const item of items) {
      const fullPath = join(path, item)
      const stat = statSync(fullPath)
      if (stat.isDirectory()) {
        const found = scan(fullPath)
        if (found) return found
      } else if (
        (extname(item) === ".js" || extname(item) === ".ts") &&
        item.replace(/\.(js|ts)$/, "") === filename
      ) {
        return fullPath
      }
    }
    return null
  }
  return scan(dir)
}
