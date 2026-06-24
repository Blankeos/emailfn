import type { AdapterName, EmailAdapter } from "../types"
import { getEmailFiles, hasRenderFunction } from "../core/fileTree"
import { dartAdapter } from "./dart/index"
import { csharpAdapter } from "./csharp/index"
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
}

export function getAdapter(name: string): EmailAdapter {
  if (name in adapters) return adapters[name as AdapterName]
  throw new Error(
    `Unknown adapter "${name}". Supported adapters: ${Object.keys(adapters).join(", ")}`
  )
}

export function detectAdapter(dir: string): EmailAdapter | null {
  const matches = Object.values(adapters).filter((adapter) => {
    const filter = adapter.name === "ts" ? undefined : hasRenderFunction
    return getEmailFiles(dir, adapter.extensions, filter).length > 0
  })

  return matches.length === 1 ? matches[0] : null
}
