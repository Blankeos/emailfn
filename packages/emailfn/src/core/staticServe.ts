import { existsSync, readFileSync } from "node:fs"
import { join } from "node:path"

export function serveStatic(distPath: string, urlPath: string): Response | null {
  let filePath = join(distPath, urlPath === "/" ? "index.html" : urlPath)

  if (!existsSync(filePath)) {
    filePath = join(distPath, "index.html")
  }

  if (!existsSync(filePath)) return null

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
}
