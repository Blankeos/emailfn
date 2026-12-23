import { realpathSync } from "node:fs"
import { relative, resolve } from "node:path"
import { isInsideDir } from "./fileTree"

export function errorMessage(error: unknown) {
  return error instanceof Error ? error.message : String(error)
}

/** Find where in the template folder an error was thrown, e.g. `marketing/launch.ts:12:8`. */
export function errorLocation(error: unknown, dir: string): string | null {
  // Stack traces may use either side of a symlink, such as macOS's /tmp.
  const roots = [resolve(dir)]
  try {
    roots.push(realpathSync(dir))
  } catch {
    // The directory was removed; the literal path is all there is.
  }
  const stack = error instanceof Error ? error.stack : undefined
  for (const match of (stack ?? "").matchAll(
    /^\s+at (?:.*\()?(\/[^()]+|[A-Za-z]:\\[^()]+):(\d+):(\d+)\)?$/gm
  )) {
    for (const root of roots) {
      if (isInsideDir(root, match[1])) return `${relative(root, match[1])}:${match[2]}:${match[3]}`
    }
  }
  return null
}

/** The message plus its location, unless the message already names the file. */
export function describeError(error: unknown, dir: string) {
  const message = errorMessage(error)
  const location = errorLocation(error, dir)
  return location && !message.includes(location) ? `${message}\n  at ${location}` : message
}
