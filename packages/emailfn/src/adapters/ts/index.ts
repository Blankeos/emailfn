import { basename } from "node:path"
import { findEmailFile, getEmailFiles } from "../../core/fileTree"
import { loadedFiles, loadModule } from "../../core/moduleCache"
import { applyDefaults } from "../../core/params"
import type { EmailAdapter, FileNode } from "../../types"
import { extractParams } from "./params"

/**
 * TypeScript adapter: loads .ts email templates via dynamic import.
 */
export const tsAdapter: EmailAdapter = {
  name: "ts",
  extensions: [".ts"],

  extractParams,

  async render(dir: string, filename: string, params: Record<string, unknown>) {
    const emailPath = findEmailFile(dir, filename, this.extensions)
    if (!emailPath) {
      throw new Error(`Template "${filename}" not found`)
    }

    const template = (await loadModule(emailPath)).default
    const file = basename(emailPath)
    if (template === undefined) {
      throw new Error(`${file} needs a default export: a function that returns an HTML string.`)
    }

    const html =
      typeof template === "function"
        ? await template(applyDefaults(extractParams(emailPath), params))
        : template
    // Tagged template helpers such as Hono's `html` return a String object.
    if (typeof html !== "string" && !(html instanceof String)) {
      const actual = html === null ? "null" : Array.isArray(html) ? "an array" : typeof html
      throw new Error(`${file} must return an HTML string, but it returned ${actual}.`)
    }
    return { html: String(html) }
  },

  scan(dir: string): FileNode[] {
    return getEmailFiles(dir, this.extensions)
  },

  loadedFiles: () => loadedFiles,
}
