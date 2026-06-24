import type { AdapterName, EmailAdapter } from "../types"
import { dartAdapter } from "./dart/index"
import { goAdapter } from "./go/index"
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
}

export function getAdapter(name: string): EmailAdapter {
  if (name in adapters) return adapters[name as AdapterName]
  throw new Error(
    `Unknown adapter "${name}". Supported adapters: ${Object.keys(adapters).join(", ")}`
  )
}
