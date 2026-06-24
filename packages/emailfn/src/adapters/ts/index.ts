import type { EmailAdapter, FileNode } from "../../types"
import { getEmailFiles, findEmailFile } from "../../core/fileTree"
import { loadModule } from "../../core/moduleCache"
import { applyDefaults } from "../../core/params"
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
      return { html: "Template not found", contentType: "text/plain" }
    }

    const mod = await loadModule(emailPath)

    const paramsWithDefaults = applyDefaults(extractParams(emailPath), params)
    const html = typeof mod.default === "function" ? await mod.default(paramsWithDefaults) : mod.default
    return { html }
  },

  scan(dir: string): FileNode[] {
    return getEmailFiles(dir, this.extensions)
  },
}
