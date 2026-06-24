import { findEmailFile, getEmailFiles, hasRenderFunction } from "../core/fileTree"
import { applyDefaults } from "../core/params"
import type { EmailAdapter, FileNode } from "../types"
import type { HarnessSpec } from "./harness"
import { runHarness } from "./harness"

export function createGeneratedHarnessAdapter(spec: HarnessSpec): EmailAdapter {
  return {
    name: spec.language,
    extensions: spec.extensions,
    extractParams: spec.extractParams,

    async render(dir: string, filename: string, params: Record<string, unknown>) {
      const emailPath = findEmailFile(dir, filename, this.extensions, hasRenderFunction)
      if (!emailPath) {
        return { html: "Template not found", contentType: "text/plain" }
      }

      const paramsWithDefaults = spec.extractParams
        ? applyDefaults(await spec.extractParams(emailPath), params)
        : params
      return runHarness(await spec.buildHarness(dir, emailPath, paramsWithDefaults))
    },

    scan(dir: string): FileNode[] {
      return getEmailFiles(dir, this.extensions, hasRenderFunction)
    },
  }
}
