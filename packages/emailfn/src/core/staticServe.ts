import { existsSync, readFileSync, statSync } from "node:fs"
import { extname, isAbsolute, relative, resolve } from "node:path"

export function serveStatic(distPath: string, urlPath: string): Response | null {
  const root = resolve(distPath)
  const requested = resolve(root, urlPath === "/" ? "index.html" : urlPath.replace(/^\/+/, ""))

  let filePath = requested
  const missing =
    !isInsideRoot(root, filePath) || !existsSync(filePath) || !statSync(filePath).isFile()
  if (missing) {
    // Missing assets should 404; only extensionless viewer routes fall back to the SPA.
    if (urlPath !== "/" && extname(requested)) return null
    filePath = resolve(root, "index.html")
  }

  if (!isInsideRoot(root, filePath) || !existsSync(filePath)) return null

  const content = readFileSync(filePath)
  let contentType = "text/html; charset=utf-8"
  if (filePath.endsWith(".js")) contentType = "application/javascript; charset=utf-8"
  else if (filePath.endsWith(".css")) contentType = "text/css; charset=utf-8"
  else if (filePath.endsWith(".json")) contentType = "application/json; charset=utf-8"
  else if (filePath.endsWith(".png")) contentType = "image/png"
  else if (filePath.endsWith(".jpg") || filePath.endsWith(".jpeg")) contentType = "image/jpeg"
  else if (filePath.endsWith(".svg")) contentType = "image/svg+xml"
  else if (filePath.endsWith(".ico")) contentType = "image/x-icon"
  else if (filePath.endsWith(".woff2")) contentType = "font/woff2"

  const isHtml = filePath.endsWith(".html")
  return new Response(content, {
    headers: {
      "Content-Type": contentType,
      "Cache-Control": isHtml ? "no-store" : "public, max-age=3600",
    },
  })
}

function isInsideRoot(root: string, target: string) {
  const rel = relative(root, target)
  return rel === "" || (!rel.startsWith("..") && !isAbsolute(rel))
}
