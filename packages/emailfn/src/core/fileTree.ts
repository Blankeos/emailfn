import { existsSync, readdirSync, readFileSync, statSync } from "node:fs"
import { basename, dirname, extname, isAbsolute, join, relative, resolve } from "node:path"
import type { FileNode } from "../types"

type EmailFileFilter = (path: string) => boolean

const collator = new Intl.Collator(undefined, { numeric: true, sensitivity: "base" })

/** Dotfiles and `_`-prefixed files/folders are helpers, not templates. */
function isHiddenOrPartial(item: string) {
  return item.startsWith(".") || item.startsWith("_")
}

function sortEntries(a: string, b: string, dir: string) {
  const aIsDir = statSync(join(dir, a)).isDirectory()
  const bIsDir = statSync(join(dir, b)).isDirectory()
  if (aIsDir !== bIsDir) return aIsDir ? -1 : 1
  return collator.compare(a, b)
}

/** A template file's name and extension. Null for other files, such as `welcome.d.ts`. */
function splitName(item: string, extensions: string[]) {
  const extension = extname(item)
  if (!extensions.includes(extension) || item.endsWith(`.d${extension}`)) return null
  return { name: item.slice(0, -extension.length), extension }
}

/** The file that wins when `welcome.ts` and `welcome.js` share a folder: the earlier extension. */
function winningFile(
  path: string,
  name: string,
  extensions: string[],
  isEmailFile: EmailFileFilter
): string | undefined {
  return extensions
    .map((extension) => join(path, `${name}${extension}`))
    .find((file) => existsSync(file) && statSync(file).isFile() && isEmailFile(file))
}

/** Normalize a template key from an API call: drop leading slashes, use forward slashes. */
export function normalizeTemplateKey(template: string) {
  return template.trim().replace(/\\/g, "/").replace(/^\/+/, "")
}

export function isInsideDir(dir: string, target: string) {
  const rel = relative(dir, target)
  return rel !== "" && !rel.startsWith("..") && !isAbsolute(rel)
}

/**
 * Scan a template directory and return a sorted tree.
 * Folder and file paths are relative to the template root (e.g. `/marketing/launch`).
 * `onIgnored` hears about files that lose their name to another extension.
 */
export function getEmailFiles(
  dir: string,
  extensions: string[],
  isEmailFile: EmailFileFilter = () => true,
  onIgnored?: (file: string, winner: string) => void
): FileNode[] {
  function scan(path: string, urlPrefix: string): FileNode[] {
    const items = readdirSync(path)
      .filter((item) => !isHiddenOrPartial(item))
      .sort((a, b) => sortEntries(a, b, path))
    const nodes: FileNode[] = []

    for (const item of items) {
      const fullPath = join(path, item)
      const stat = statSync(fullPath)

      if (stat.isDirectory()) {
        const childPrefix = `${urlPrefix}/${item}`
        const children = scan(fullPath, childPrefix)
        if (children.length > 0) {
          nodes.push({
            name: item,
            path: childPrefix,
            type: "folder",
            children,
          })
        }
      } else {
        const file = splitName(item, extensions)
        if (!file || !isEmailFile(fullPath)) continue

        const winner = winningFile(path, file.name, extensions, isEmailFile)
        if (winner && winner !== fullPath) {
          onIgnored?.(relative(dir, fullPath), relative(dir, winner))
          continue
        }
        nodes.push({
          name: file.name,
          path: `${urlPrefix}/${file.name}`,
          type: "file",
          extension: file.extension,
        })
      }
    }

    return nodes
  }

  return scan(dir, "")
}

/**
 * Resolve a template key to a file on disk.
 *
 * Supported forms:
 * - `marketing/launch` (canonical, relative to the template dir)
 * - `/marketing/launch` (leading slash)
 * - `marketing/launch.ts` (with the adapter extension)
 * - `launch` (legacy flat name, falls back to a recursive basename search)
 */
export function findEmailFile(
  dir: string,
  filename: string,
  extensions: string[],
  isEmailFile: EmailFileFilter = () => true
): string | null {
  const cleaned = normalizeTemplateKey(filename)
  if (!cleaned) return null

  const root = resolve(dir)
  const parts = cleaned.split("/")
  if (parts.some((part) => part === "" || part === "." || part === ".." || part.startsWith("_"))) {
    return null
  }

  const direct = resolve(root, cleaned)
  if (isInsideDir(root, direct) && existsSync(direct)) {
    const stat = statSync(direct)
    if (stat.isFile() && splitName(basename(direct), extensions) && isEmailFile(direct)) {
      return direct
    }
  }

  // A key without an extension resolves directly inside the template root.
  if (!extensions.includes(extname(cleaned))) {
    const file = isInsideDir(root, direct)
      ? winningFile(dirname(direct), basename(direct), extensions, isEmailFile)
      : undefined
    if (file && splitName(basename(file), extensions)) return file
  }

  // Legacy callers pass just the file basename. Keep that working when it is unique (or
  // when the flat file exists at the root), but never let it escape the template dir.
  if (!cleaned.includes("/")) {
    return findLegacyByBasename(cleaned, extensions, isEmailFile, root)
  }

  return null
}

function findLegacyByBasename(
  name: string,
  extensions: string[],
  isEmailFile: EmailFileFilter,
  current: string
): string | null {
  const items = readdirSync(current)
    .filter((item) => !isHiddenOrPartial(item))
    .sort((a, b) => sortEntries(a, b, current))

  for (const item of items) {
    const fullPath = join(current, item)
    const stat = statSync(fullPath)
    if (stat.isDirectory()) {
      const found = findLegacyByBasename(name, extensions, isEmailFile, fullPath)
      if (found) return found
    } else {
      if (splitName(item, extensions)?.name !== name) continue
      const file = winningFile(current, name, extensions, isEmailFile)
      if (file) return file
    }
  }

  return null
}

const RENDER_FUNCTION = new RegExp(
  [
    // Python, Ruby, PHP and Rust: `def render`, `function render`, `pub fn render`
    String.raw`^\s*(?:pub\s+)?(?:async\s+)?(?:function|def|fn)\s+render\b`,
    // Go: `func RenderWelcome`
    String.raw`^func\s+Render\w*\s*\(`,
    // Java, C# and Dart: `static String render(`, `string Render(`, `Future<String> render(`
    String.raw`\b[Ss]tring>?\s+[Rr]ender\s*\(`,
  ].join("|"),
  "m"
)

export function hasRenderFunction(path: string): boolean {
  return RENDER_FUNCTION.test(readFileSync(path, "utf8"))
}

/** Convert a FileNode path (`/marketing/launch`) into the API template key. */
export function templateKeyFromNodePath(path: string) {
  return normalizeTemplateKey(path)
}

/** Return the first file in a template tree, searching depth-first. */
export function findFirstFile(nodes: FileNode[]): FileNode | null {
  for (const node of nodes) {
    if (node.type === "file") return node
    if (node.children) {
      const found = findFirstFile(node.children)
      if (found) return found
    }
  }
  return null
}

export function hasFile(nodes: FileNode[], nodePath: string): boolean {
  for (const node of nodes) {
    if (node.path === nodePath) return true
    if (node.children && hasFile(node.children, nodePath)) return true
  }
  return false
}
