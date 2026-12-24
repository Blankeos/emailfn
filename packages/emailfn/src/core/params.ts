import type { ParamDef, ParamsSchema } from "../types"

export function applyDefaults(
  schema: ParamsSchema,
  params: Record<string, unknown>
): Record<string, unknown> {
  const next: Record<string, unknown> = { ...params }

  for (const [key, def] of Object.entries(schema)) {
    if (next[key] === undefined && def.default !== undefined) {
      next[key] = def.default
    }
  }

  return next
}

/** Parse the value written after an `@default` or `@example` tag. Quotes are optional. */
export function parseDefaultValue(
  raw: string,
  type: ParamDef["type"]
): string | number | boolean | undefined {
  const trimmed = raw.trim()
  if (!trimmed || /^(?:null|NULL|nil|None|undefined)$/.test(trimmed)) return undefined
  // Lists are written in the template's language, so its adapter reads them.
  if (type === "list") return undefined

  if (type === "boolean") {
    if (/^true$/i.test(trimmed)) return true
    if (/^false$/i.test(trimmed)) return false
    return undefined
  }

  if (type === "number") {
    const num = Number(unquote(trimmed))
    return Number.isNaN(num) ? undefined : num
  }

  return unquote(trimmed)
}

/** Strip one matching pair of quotes. Text with an apostrophe, like `it's`, is left alone. */
export function unquote(value: string) {
  const match = value.trim().match(/^(["'])([\s\S]*)\1$/)
  return match ? match[2].replace(/\\(["'])/g, "$1") : value.trim()
}

/** Interpret a query string value as the closest JSON scalar for legacy render URLs. */
export function parseQueryParamValue(value: string): unknown {
  if (value === "") return ""
  if (value === "true") return true
  if (value === "false") return false
  if (/^-?(?:0|[1-9]\d*)(?:\.\d+)?$/.test(value)) return Number(value)
  if (
    (value.startsWith("{") && value.endsWith("}")) ||
    (value.startsWith("[") && value.endsWith("]"))
  ) {
    try {
      return JSON.parse(value)
    } catch {
      return value
    }
  }
  return value
}
