import { readdirSync, statSync } from "node:fs"
import { extname, join } from "node:path"
import type { FileNode } from "../types"

export function getEmailFiles(dir: string, extensions: string[]): FileNode[] {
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
      } else if (extensions.includes(extname(item))) {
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

export function findEmailFile(dir: string, filename: string, extensions: string[]): string | null {
  function scan(path: string): string | null {
    const items = readdirSync(path)
    for (const item of items) {
      const fullPath = join(path, item)
      const stat = statSync(fullPath)
      if (stat.isDirectory()) {
        const found = scan(fullPath)
        if (found) return found
      } else if (
        extensions.includes(extname(item)) &&
        item.slice(0, -extname(item).length) === filename
      ) {
        return fullPath
      }
    }
    return null
  }
  return scan(dir)
}
