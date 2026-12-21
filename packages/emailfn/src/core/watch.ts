import { isAbsolute, relative } from "node:path"

/** True when a watched path sits inside a dotfile or dot-directory such as `.emailfn` or `.git`. */
export function isIgnoredWatchPath(root: string, filePath: string) {
  const rel = relative(root, filePath)
  if (!rel || rel.startsWith("..") || isAbsolute(rel)) return false
  return rel.split(/[/\\]/).some((segment) => segment.startsWith("."))
}
