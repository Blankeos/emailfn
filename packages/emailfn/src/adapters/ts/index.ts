import type { EmailAdapter, FileNode } from "../../types"
import { getEmailFiles, findEmailFile } from "../../core/fileTree"
import { loadModule } from "../../core/moduleCache"

/**
 * TypeScript adapter: loads .ts / .js email templates via dynamic import.
 */
export const tsAdapter: EmailAdapter = {
  name: "ts",
  extensions: [".ts", ".js"],

  async render(dir: string, filename: string, params: Record<string, unknown>) {
    const emailPath = findEmailFile(dir, filename, this.extensions)
    if (!emailPath) {
      return { html: "Template not found", contentType: "text/plain" }
    }

    const mod = await loadModule(emailPath)

    const html = typeof mod.default === "function" ? await mod.default(params) : mod.default
    return { html }
  },

  scan(dir: string): FileNode[] {
    return getEmailFiles(dir, this.extensions)
  },
}
