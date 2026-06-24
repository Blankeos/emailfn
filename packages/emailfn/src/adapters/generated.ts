import { findEmailFile, getEmailFiles, hasRenderFunction } from "../core/fileTree"
import type { EmailAdapter, FileNode } from "../types"
import type { HarnessSpec } from "./harness"
import { runHarness } from "./harness"

export function createGeneratedHarnessAdapter(spec: HarnessSpec): EmailAdapter {
  return {
    name: spec.language,
    extensions: spec.extensions,

    async render(dir: string, filename: string, params: Record<string, unknown>) {
      const emailPath = findEmailFile(dir, filename, this.extensions, hasRenderFunction)
      if (!emailPath) {
        return { html: "Template not found", contentType: "text/plain" }
      }

      return runHarness(spec.buildHarness(dir, emailPath, params))
    },

    scan(dir: string): FileNode[] {
      return getEmailFiles(dir, this.extensions, hasRenderFunction)
    },
  }
}
