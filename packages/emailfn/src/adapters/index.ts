import type { AdapterName, EmailAdapter } from "../types"
import { bloodAdapter } from "./blood/index"
import { csharpAdapter } from "./csharp/index"
import { dartAdapter } from "./dart/index"
import { goAdapter } from "./go/index"
import { javaAdapter } from "./java/index"
import { phpAdapter } from "./php/index"
import { pythonAdapter } from "./python/index"
import { rubyAdapter } from "./ruby/index"
import { rustAdapter } from "./rust/index"
import { tsAdapter } from "./ts/index"

export const adapters: Record<AdapterName, EmailAdapter> = {
  ts: tsAdapter,
  rust: rustAdapter,
  dart: dartAdapter,
  go: goAdapter,
  ruby: rubyAdapter,
  python: pythonAdapter,
  java: javaAdapter,
  csharp: csharpAdapter,
  php: phpAdapter,
  blood: bloodAdapter,
}

/** What `--adapter` accepts. `js` is the TypeScript adapter, and makes `init` write a `.js` file. */
export const adapterNames = ["ts", "js", ...Object.keys(adapters).slice(1)]

export function getAdapter(name: string): EmailAdapter {
  if (name === "js") return tsAdapter
  if (name in adapters) return adapters[name as AdapterName]
  throw new Error(`Unknown adapter "${name}". Supported adapters: ${adapterNames.join(", ")}`)
}

/** Every adapter that has templates in `dir`. */
export function detectAdapters(dir: string): EmailAdapter[] {
  return Object.values(adapters).filter((adapter) => adapter.scan(dir).length > 0)
}

export function detectAdapter(dir: string): EmailAdapter | null {
  const matches = detectAdapters(dir)
  return matches.length === 1 ? matches[0] : null
}
