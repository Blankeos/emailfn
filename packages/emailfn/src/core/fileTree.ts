import { readFileSync, readdirSync, statSync } from "node:fs"
import { extname, join } from "node:path"
import type { FileNode } from "../types"

type EmailFileFilter = (path: string) => boolean

export function getEmailFiles(
  dir: string,
  extensions: string[],
  isEmailFile: EmailFileFilter = () => true
): FileNode[] {
  function scan(path: string): FileNode[] {
    const items = readdirSync(path)
    const nodes: FileNode[] = []

    for (const item of items) {
      if (item.startsWith(".")) continue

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
      } else if (extensions.includes(extname(item)) && isEmailFile(fullPath)) {
        const noExtName = item.slice(0, -extname(item).length)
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

export function findEmailFile(
  dir: string,
  filename: string,
  extensions: string[],
  isEmailFile: EmailFileFilter = () => true
): string | null {
  function scan(path: string): string | null {
    const items = readdirSync(path)
    for (const item of items) {
      if (item.startsWith(".")) continue

      const fullPath = join(path, item)
      const stat = statSync(fullPath)
      if (stat.isDirectory()) {
        const found = scan(fullPath)
        if (found) return found
      } else if (
        extensions.includes(extname(item)) &&
        isEmailFile(fullPath) &&
        item.slice(0, -extname(item).length) === filename
      ) {
        return fullPath
      }
    }
    return null
  }
  return scan(dir)
}

export function hasRenderFunction(path: string): boolean {
  const source = readFileSync(path, "utf8")
  return /(?:^|\n)\s*(?:export\s+)?(?:pub\s+)?(?:public\s+)?(?:static\s+)?(?:async\s+)?(?:function\s+render\b|def\s+render\b|String\s+render\b|string\s+Render\b|String\s+Render\b|fn\s+render\b|func\s+Render\w*\b)/.test(
    source
  )
}
