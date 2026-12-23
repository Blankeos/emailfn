import { existsSync, readFileSync, statSync } from "node:fs"
import { extname, isAbsolute, relative, resolve } from "node:path"

const CONTENT_TYPES: Record<string, string> = {
  ".html": "text/html; charset=utf-8",
  ".js": "application/javascript; charset=utf-8",
  ".mjs": "application/javascript; charset=utf-8",
  ".css": "text/css; charset=utf-8",
  ".json": "application/json; charset=utf-8",
  ".map": "application/json; charset=utf-8",
  ".txt": "text/plain; charset=utf-8",
  ".png": "image/png",
  ".jpg": "image/jpeg",
  ".jpeg": "image/jpeg",
  ".webp": "image/webp",
  ".svg": "image/svg+xml",
  ".ico": "image/x-icon",
  ".woff": "font/woff",
  ".woff2": "font/woff2",
}

export function serveStatic(distPath: string, urlPath: string): Response | null {
  const root = resolve(distPath)
  const decoded = decodePath(urlPath)
  if (decoded === null || decoded.includes("\0") || decoded.includes("\\")) return null

  const relativePath = decoded === "/" ? "index.html" : decoded.replace(/^\/+/, "")
  const requested = resolve(root, relativePath)
  if (!isInsideRoot(root, requested)) return null

  let filePath = requested
  if (!isFile(filePath)) {
    // Missing assets should 404; only extensionless viewer routes fall back to the SPA.
    if (decoded !== "/" && extname(requested)) return null
    filePath = resolve(root, "index.html")
  }

  if (!isInsideRoot(root, filePath) || !isFile(filePath)) return null

  return fileResponse(filePath, readFileSync(filePath))
}

/** Serve the viewer from memory. Used by the standalone binary, which has no `dist/` on disk. */
export function serveEmbedded(files: Record<string, string>, urlPath: string): Response | null {
  const decoded = decodePath(urlPath)
  if (decoded === null) return null
  const key = decoded.replace(/^\/+/, "") || "index.html"
  const name = Object.hasOwn(files, key) ? key : extname(key) ? null : "index.html"
  if (!name || !Object.hasOwn(files, name)) return null
  return fileResponse(name, Buffer.from(files[name], "base64"))
}

function fileResponse(filePath: string, content: Buffer<ArrayBuffer>) {
  const contentType = CONTENT_TYPES[extname(filePath).toLowerCase()] ?? "text/html; charset=utf-8"
  const isHtml = filePath.toLowerCase().endsWith(".html")

  return new Response(content, {
    headers: {
      "Content-Type": contentType,
      "Cache-Control": isHtml ? "no-store" : "public, max-age=3600",
    },
  })
}

function decodePath(urlPath: string) {
  try {
    return decodeURIComponent(urlPath)
  } catch {
    return null
  }
}

function isFile(path: string) {
  if (!existsSync(path)) return false
  try {
    return statSync(path).isFile()
  } catch {
    return false
  }
}

function isInsideRoot(root: string, target: string) {
  const rel = relative(root, target)
  return rel === "" || (!rel.startsWith("..") && !isAbsolute(rel))
}
