import { basename } from "node:path"
import { findEmailFile, getEmailFiles } from "../../core/fileTree"
import { loadedFiles, loadModule } from "../../core/moduleCache"
import { applyDefaults } from "../../core/params"
import type { EmailAdapter, FileNode, RenderResult } from "../../types"
import { extractParams } from "./params"

/**
 * TypeScript and JavaScript adapter: loads email templates via dynamic import. The default export is
 * the HTML; optional `subject` and `text` exports take the same props.
 */
export const tsAdapter: EmailAdapter = {
  name: "ts",
  // The first one wins when two files share a name.
  extensions: [".ts", ".js", ".mjs"],

  extractParams,

  async render(dir: string, filename: string, params: Record<string, unknown>) {
    const emailPath = findEmailFile(dir, filename, this.extensions)
    if (!emailPath) {
      throw new Error(`Template "${filename}" not found`)
    }

    const module = await loadModule(emailPath)
    const template = module.default
    const file = basename(emailPath)
    if (template === undefined) {
      throw new Error(`${file} needs a default export: a function that returns an HTML string.`)
    }

    const props = applyDefaults(extractParams(emailPath), params)
    const html = typeof template === "function" ? await template(props) : template
    // Tagged template helpers such as Hono's `html` return a String object.
    if (typeof html !== "string" && !(html instanceof String)) {
      const actual = html === null ? "null" : Array.isArray(html) ? "an array" : typeof html
      throw new Error(`${file} must return an HTML string, but it returned ${actual}.`)
    }

    const result: RenderResult = { html: String(html) }
    for (const name of ["subject", "text"] as const) {
      // `module.exports.subject = …` ends up on the function itself.
      const value =
        module[name] ??
        (typeof template === "function" && Object.hasOwn(template, name)
          ? template[name]
          : undefined)
      // Anything else under these names belongs to the template, not to emailfn.
      if (typeof value !== "string" && typeof value !== "function") continue
      try {
        const rendered = typeof value === "function" ? await value(props) : value
        if (typeof rendered !== "string" && !(rendered instanceof String)) {
          throw new Error(`"${name}" in ${file} must be a string or a function that returns one.`)
        }
        result[name] = String(rendered)
      } catch (error) {
        result.errors = { ...result.errors, [name]: error }
      }
    }
    return result
  },

  scan(dir: string): FileNode[] {
    return getEmailFiles(dir, this.extensions)
  },

  loadedFiles: () => loadedFiles,
}
