import type { EmailAdapter } from "../types"
import { errorLocation } from "./errors"
import { initialParamValues, listTemplateKeys, resolveTemplate } from "./runner"

export type CheckTemplateResult = {
  template: string
  ok: boolean
  durationMs: number
  error?: string
  /** Where the error was thrown, relative to the template dir, when known. */
  location?: string
}

export type CheckReport = {
  ok: boolean
  dir: string
  adapter: string
  templates: CheckTemplateResult[]
  summary: {
    total: number
    passed: number
    failed: number
  }
}

const MAX_ERROR_LENGTH = 240

/** Collapse an error into a single concise line suitable for CLI output. */
export function conciseError(error: unknown, maxLength = MAX_ERROR_LENGTH) {
  const raw = error instanceof Error ? error.message : String(error)
  const singleLine = raw.replace(/\s+/g, " ").trim() || "Unknown error"
  if (singleLine.length <= maxLength) return singleLine
  return `${singleLine.slice(0, maxLength - 1).trimEnd()}…`
}

/**
 * Render every template once using `@example`/`@default` seeded params (with
 * type-appropriate fallbacks) and report per-template pass/fail. A template also fails when its
 * `subject` or `text` export does.
 */
export async function checkTemplates(dir: string, adapter: EmailAdapter): Promise<CheckReport> {
  const keys = listTemplateKeys(dir, adapter)
  const templates: CheckTemplateResult[] = []

  for (const template of keys) {
    const startedAt = performance.now()

    try {
      const resolved = resolveTemplate(dir, adapter, template)
      if (!resolved) {
        throw new Error(`Template "${template}" not found`)
      }

      const schema = (await adapter.extractParams?.(resolved.path)) ?? {}
      const params = initialParamValues(schema)
      const { errors } = await adapter.render(dir, template, params)
      if (errors) throw errors.subject ?? errors.text

      templates.push({
        template,
        ok: true,
        durationMs: Math.max(0, Math.round(performance.now() - startedAt)),
      })
    } catch (error) {
      const location = errorLocation(error, dir)
      templates.push({
        template,
        ok: false,
        durationMs: Math.max(0, Math.round(performance.now() - startedAt)),
        error: conciseError(error),
        ...(location ? { location } : {}),
      })
    }
  }

  const passed = templates.filter((result) => result.ok).length
  const failed = templates.length - passed

  return {
    ok: failed === 0,
    dir,
    adapter: adapter.name,
    templates,
    summary: { total: templates.length, passed, failed },
  }
}
