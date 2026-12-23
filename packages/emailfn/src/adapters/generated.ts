import { basename } from "node:path"
import { findEmailFile, getEmailFiles, hasRenderFunction } from "../core/fileTree"
import { applyDefaults } from "../core/params"
import type { EmailAdapter, FileNode } from "../types"
import type { HarnessSpec } from "./harness"
import { runHarness } from "./harness"

const renderQueues = new Map<string, Promise<void>>()

/** Run renders that share a build directory one at a time. */
async function serialize<T>(key: string, task: () => Promise<T>): Promise<T> {
  const previous = renderQueues.get(key) ?? Promise.resolve()
  const result = previous.then(task)
  // The queue only tracks completion. The caller handles the failure; letting it reject here too
  // would be an unhandled rejection, which takes the whole dev server down.
  const settled = result.then(
    () => {},
    () => {}
  )
  renderQueues.set(key, settled)
  try {
    return await result
  } finally {
    if (renderQueues.get(key) === settled) renderQueues.delete(key)
  }
}

export function createGeneratedHarnessAdapter(spec: HarnessSpec): EmailAdapter {
  return {
    name: spec.language,
    extensions: spec.extensions,
    extractParams: spec.extractParams,

    async render(dir: string, filename: string, params: Record<string, unknown>) {
      const emailPath = findEmailFile(dir, filename, this.extensions, hasRenderFunction)
      if (!emailPath) {
        const exists = findEmailFile(dir, filename, this.extensions)
        throw new Error(
          exists ? `${basename(exists)} has no render function` : `Template "${filename}" not found`
        )
      }

      const render = async () => {
        const schema = await spec.extractParams(emailPath)
        const values = applyDefaults(schema, params)
        if (!spec.hasZeroValues) {
          for (const [name, def] of Object.entries(schema)) {
            if (values[name] === undefined && !def.optional) {
              throw new Error(`Missing param: ${name}`)
            }
          }
        }
        return runHarness(await spec.buildHarness(dir, emailPath, values))
      }

      return spec.serializeRenders ? serialize(`${spec.language}:${dir}`, render) : render()
    },

    scan(dir: string): FileNode[] {
      return getEmailFiles(dir, this.extensions, hasRenderFunction)
    },
  }
}
