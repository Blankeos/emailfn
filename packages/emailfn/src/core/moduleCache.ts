import { mkdtempSync, rmSync } from "node:fs"
import { tmpdir } from "node:os"
import { join } from "node:path"
import { pathToFileURL } from "node:url"

let importSequence = 0

/**
 * Load a TypeScript email template with its current local imports.
 *
 * Templates can import shared helpers (and npm packages). Caching those imports directly would
 * leave the preview stale after editing a helper, so each render bundles the entry fresh and
 * imports the result under a unique URL. The bundle is removed right after it has loaded.
 */
export async function loadModule(path: string) {
  const outdir = mkdtempSync(join(tmpdir(), "emailfn-template-"))

  try {
    let result: Awaited<ReturnType<typeof Bun.build>>
    try {
      result = await Bun.build({
        entrypoints: [path],
        target: "bun",
        format: "esm",
        outdir,
        sourcemap: "none",
      })
    } catch (error) {
      throw new Error(formatBuildError(error, path))
    }

    if (!result.success) {
      const details = result.logs
        .map((log) => log.message?.trim() || String(log))
        .filter(Boolean)
        .join("\n")
      throw new Error(details || `Failed to compile ${path}`)
    }

    const entry =
      result.outputs.find((output) => output.kind === "entry-point") ?? result.outputs[0]
    if (!entry) {
      throw new Error(`Template compiled without an output: ${path}`)
    }

    const url = `${pathToFileURL(entry.path).href}?t=${Date.now()}-${importSequence++}`
    return await import(url)
  } finally {
    rmSync(outdir, { recursive: true, force: true })
  }
}

type BuildMessageLike = {
  message?: string
  position?: { file?: string; line?: number; column?: number; lineText?: string }
}

function formatBuildError(error: unknown, fallbackPath: string) {
  const messages = (error as { errors?: BuildMessageLike[] })?.errors
  if (Array.isArray(messages) && messages.length > 0) {
    return messages
      .map((entry) => {
        const message = entry.message?.trim() || "Template failed to compile"
        const position = entry.position
        if (!position) return message
        const file = position.file || fallbackPath
        const line = position.line ?? 0
        const column = position.column ?? 0
        const snippet = position.lineText ? `\n  ${position.lineText}` : ""
        return `${message}\n  at ${file}:${line}:${column + 1}${snippet}`
      })
      .join("\n")
  }

  return error instanceof Error ? error.message : String(error)
}
