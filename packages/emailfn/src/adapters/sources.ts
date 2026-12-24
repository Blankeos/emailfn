import { existsSync, readdirSync, readFileSync } from "node:fs"
import { dirname, extname, join, relative } from "node:path"

export type SourceFile = { path: string; source: string }

type SourceSpec = {
  extension: string
  /** Names this file contributes to the shared namespace (types, functions, modules). */
  declares(file: SourceFile): string[]
  /** Whether a source uses any of these names. By default, whether it contains one as a word. */
  mentions?(source: string, names: string[]): boolean
}

/**
 * Collect the template plus only the sibling files it actually uses, following references
 * transitively. Compiled languages share one namespace per build, so including every file would let
 * one broken template (or two templates that both declare `Props`) break all the others.
 *
 * Helpers are looked up next to the template and in each parent up to the template root, including
 * `_partials/` style folders at each level. Closer files win.
 */
export function collectSources(dir: string, emailPath: string, spec: SourceSpec): SourceFile[] {
  const template = { path: emailPath, source: readFileSync(emailPath, "utf8") }
  const taken = new Set(spec.declares(template))
  const included = [template]
  let candidates = candidatePaths(dir, emailPath, spec.extension).map((path) => {
    const file = { path, source: readFileSync(path, "utf8") }
    return { file, names: spec.declares(file) }
  })

  for (const current of included) {
    const words = new Set(current.source.match(/[A-Za-z_]\w*/g))
    const uses = (names: string[]) =>
      spec.mentions?.(current.source, names) ?? names.some((name) => words.has(name))
    candidates = candidates.filter(({ file, names }) => {
      if (names.some((name) => taken.has(name))) return false
      if (names.length === 0 || !uses(names)) return true
      for (const name of names) taken.add(name)
      included.push(file)
      return false
    })
  }

  return included
}

function candidatePaths(dir: string, emailPath: string, extension: string) {
  const paths: string[] = []
  const addFiles = (folder: string) => {
    for (const entry of readdirSync(folder, { withFileTypes: true }).sort((a, b) =>
      a.name.localeCompare(b.name)
    )) {
      const path = join(folder, entry.name)
      if (entry.isDirectory()) {
        if (entry.name.startsWith("_")) addFiles(path)
      } else if (extname(entry.name) === extension && path !== emailPath) {
        paths.push(path)
      }
    }
  }

  let folder = dirname(emailPath)
  while (existsSync(folder)) {
    addFiles(folder)
    if (relative(dir, folder) === "" || relative(dir, folder).startsWith("..")) break
    folder = dirname(folder)
  }
  return [...new Set(paths)]
}

/** True when the template's render function takes no arguments. */
export function hasNoRenderArgs(source: string, name: string) {
  return new RegExp(
    `\\b(?:fn|func|function|def|[Ss]tring>?)\\s+${name}\\s*(?:\\(\\s*\\)|$)`,
    "m"
  ).test(source)
}
