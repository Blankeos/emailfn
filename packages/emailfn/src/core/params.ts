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

export function mergeSchemas(primary: ParamsSchema, fallback: ParamsSchema): ParamsSchema {
  return { ...fallback, ...primary }
}
