import { mkdtempSync, readFileSync, realpathSync, rmSync } from "node:fs"
import { tmpdir } from "node:os"
import { basename, dirname, extname, join } from "node:path"
import { pathToFileURL } from "node:url"

let importSequence = 0

/** Local files bundled by any render in this process. */
export const loadedFiles = new Set<string>()

/**
 * Bundles run from a temp folder, so `import.meta.dir` and friends would point there and break
 * templates that read files next to themselves. Replace them with the original location.
 */
const localSources: Bun.BunPlugin = {
  name: "emailfn-local-sources",
  setup(build) {
    build.onLoad({ filter: /\.[cm]?[jt]sx?$/ }, ({ path }) => {
      if (/[\\/]node_modules[\\/]/.test(path)) return undefined
      loadedFiles.add(path)

      const source = readFileSync(path, "utf8")
      if (!source.includes("import.meta.")) return undefined
      const values: Record<string, string> = {
        dir: dirname(path),
        dirname: dirname(path),
        file: basename(path),
        filename: path,
        path,
        url: pathToFileURL(path).href,
      }
      return {
        contents: source.replace(
          /\bimport\.meta\.(dirname|dir|filename|file|path|url)\b/g,
          (_, key: string) => JSON.stringify(values[key])
        ),
        loader: extname(path).replace(/^\.[cm]?/, "") as Bun.Loader,
      }
    })
  },
}

/**
 * Load a TypeScript email template with its current local imports.
 *
 * Templates can import shared helpers (and npm packages). Caching those imports directly would
 * leave the preview stale after editing a helper, so each render bundles the entry fresh and
 * imports the result under a unique URL. The bundle is removed right after it has loaded.
 */
export async function loadModule(path: string) {
  // Source maps are relative to this folder, so a symlink such as macOS's /tmp would break them.
  const outdir = mkdtempSync(join(realpathSync(tmpdir()), "emailfn-template-"))

  try {
    let result: Awaited<ReturnType<typeof Bun.build>>
    try {
      result = await Bun.build({
        entrypoints: [path],
        target: "bun",
        format: "esm",
        outdir,
        // Lets runtime errors point at the template instead of the bundle.
        sourcemap: "inline",
        plugins: [localSources],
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
