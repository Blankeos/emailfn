import { existsSync, readdirSync, readFileSync, statSync } from "node:fs"
import { extname, isAbsolute, join, relative, resolve } from "node:path"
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

/** Normalize a template key from an API call: drop leading slashes, use forward slashes. */
export function normalizeTemplateKey(template: string) {
  return template.trim().replace(/\\/g, "/").replace(/^\/+/, "")
}

function isInsideDir(dir: string, target: string) {
  const rel = relative(dir, target)
  return rel !== "" && !rel.startsWith("..") && !isAbsolute(rel)
}

/**
 * Scan a template directory and return a sorted tree.
 * Folder and file paths are relative to the template root (e.g. `/marketing/launch`).
 */
export function getEmailFiles(
  dir: string,
  extensions: string[],
  isEmailFile: EmailFileFilter = () => true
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
        const ext = extname(item)
        if (!extensions.includes(ext) || !isEmailFile(fullPath)) continue

        const noExtName = item.slice(0, -ext.length)
        nodes.push({
          name: noExtName,
          path: `${urlPrefix}/${noExtName}`,
          type: "file",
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
    if (stat.isFile() && extensions.includes(extname(direct)) && isEmailFile(direct)) {
      return direct
    }
  }

  // A key without an extension resolves directly inside the template root.
  if (!extensions.includes(extname(cleaned))) {
    for (const ext of extensions) {
      const candidate = `${direct}${ext}`
      if (isInsideDir(root, candidate) && existsSync(candidate) && statSync(candidate).isFile()) {
        if (isEmailFile(candidate)) return candidate
      }
    }
  }

  // Legacy callers pass just the file basename. Keep that working when it is unique (or
  // when the flat file exists at the root), but never let it escape the template dir.
  if (!cleaned.includes("/")) {
    return findLegacyByBasename(cleaned, extensions, isEmailFile, root)
  }

  return null
}

function findLegacyByBasename(
  basename: string,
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
      const found = findLegacyByBasename(basename, extensions, isEmailFile, fullPath)
      if (found) return found
    } else {
      const ext = extname(item)
      if (extensions.includes(ext) && item.slice(0, -ext.length) === basename) {
        if (isEmailFile(fullPath)) return fullPath
      }
    }
  }

  return null
}

export function hasRenderFunction(path: string): boolean {
  const source = readFileSync(path, "utf8")
  return /(?:^|\n)\s*(?:export\s+)?(?:pub\s+)?(?:public\s+)?(?:static\s+)?(?:async\s+)?(?:function\s+render\b|def\s+render\b|String\s+render\b|string\s+Render\b|String\s+Render\b|fn\s+render\b|func\s+Render\w*\b)/.test(
    source
  )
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
