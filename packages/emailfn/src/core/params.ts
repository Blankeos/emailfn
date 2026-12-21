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

export function parseDefaultValue(
  raw: string,
  type: ParamDef["type"]
): string | number | boolean | undefined {
  const trimmed = raw.trim()
  if (!trimmed) return undefined

  if (type === "boolean") {
    if (trimmed === "true") return true
    if (trimmed === "false") return false
    return undefined
  }

  if (type === "number") {
    const num = Number(trimmed)
    return Number.isNaN(num) ? undefined : num
  }

  return unquote(trimmed)
}

export function unquote(value: string) {
  return value.trim().replace(/^['"]|['"]$/g, "")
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

export function mergeSchemas(primary: ParamsSchema, fallback: ParamsSchema): ParamsSchema {
  return { ...fallback, ...primary }
}
