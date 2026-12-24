import { readdirSync } from "node:fs"
import path from "node:path"
import type { Plugin } from "vite"
import { extractParams } from "../../../packages/emailfn/src/adapters/ts/params"

const ID = "virtual:template-params"
const dir = path.resolve(import.meta.dirname, "../content/templates")

/**
 * The variables of every site template, read from their types by emailfn's own parser. The parser
 * needs the TypeScript compiler, so it runs at build time and the page only gets the result.
 */
export function templateParams(): Plugin {
  return {
    name: "template-params",
    resolveId: (id) => (id === ID ? `\0${ID}` : undefined),
    load(id) {
      if (id !== `\0${ID}`) return
      const files = readdirSync(dir).filter((name) => /^[^_].*\.ts$/.test(name))
      const params = Object.fromEntries(
        files.map((name) => {
          const file = path.join(dir, name)
          this.addWatchFile(file)
          return [name.slice(0, -3), extractParams(file)]
        })
      )
      return `export default ${JSON.stringify(params)}`
    },
  }
}
