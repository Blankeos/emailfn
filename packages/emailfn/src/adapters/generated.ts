import { findEmailFile, getEmailFiles, hasRenderFunction } from "../core/fileTree"
import { applyDefaults } from "../core/params"
import type { EmailAdapter, FileNode } from "../types"
import type { HarnessSpec } from "./harness"
import { runHarness } from "./harness"

const renderQueues = new Map<string, Promise<unknown>>()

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

      const render = async () => {
        const paramsWithDefaults = spec.extractParams
          ? applyDefaults(await spec.extractParams(emailPath), params)
          : params
        return runHarness(await spec.buildHarness(dir, emailPath, paramsWithDefaults))
      }

      if (!spec.serializeRenders) return render()

      const key = `${spec.language}:${dir}`
      const previous = renderQueues.get(key) ?? Promise.resolve()
      const next = previous.catch(() => {}).then(render)
      renderQueues.set(
        key,
        next.finally(() => {
          if (renderQueues.get(key) === next) renderQueues.delete(key)
        })
      )
      return next
    },

    scan(dir: string): FileNode[] {
      return getEmailFiles(dir, this.extensions, hasRenderFunction)
    },
  }
}
