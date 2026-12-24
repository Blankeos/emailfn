import type { EmailAdapter, FileNode, ListItemDef, ParamDef, ParamsSchema } from "../types"
import { findEmailFile, normalizeTemplateKey, templateKeyFromNodePath } from "./fileTree"
import { applyDefaults } from "./params"

const collator = new Intl.Collator(undefined, { numeric: true, sensitivity: "base" })

/** Resolve a template key to a file on disk using the adapter's extensions. */
export function findTemplatePath(dir: string, adapter: EmailAdapter, template: string) {
  return findEmailFile(dir, template, adapter.extensions)
}

export function resolveTemplate(dir: string, adapter: EmailAdapter, template: string) {
  const path = findTemplatePath(dir, adapter, template)
  if (!path) return null
  return { key: normalizeTemplateKey(template), path }
}

/** Flatten the adapter's template tree into canonical keys, sorted for stable output. */
export function listTemplateKeys(dir: string, adapter: EmailAdapter): string[] {
  const keys: string[] = []

  const visit = (nodes: FileNode[]) => {
    for (const node of nodes) {
      if (node.type === "file") keys.push(templateKeyFromNodePath(node.path))
      else if (node.children) visit(node.children)
    }
  }

  visit(adapter.scan(dir))
  return keys.sort((a, b) => collator.compare(a, b))
}

/**
 * Seed values for a param schema, mirroring the viewer's initial inputs: `@example`, then
 * `@default`, then the first allowed option or an empty value of the right type. A list starts with
 * one item built the same way. Optional params without either are left out, so the template's own
 * fallback is what gets rendered.
 */
export function initialParamValues(schema: ParamsSchema): Record<string, unknown> {
  const values: Record<string, unknown> = {}

  for (const [name, def] of Object.entries(schema)) {
    const seed = def.example ?? def.default
    if (seed !== undefined) values[name] = seed
    else if (!def.optional) values[name] = emptyValue(def)
  }

  return values
}

function emptyValue(def: ParamDef) {
  if (def.type === "list") return def.item ? [initialItem(def.item)] : []
  return def.options?.[0] ?? EMPTY_VALUES[def.type]
}

function initialItem(item: ListItemDef) {
  if (item.type === "object") return initialParamValues(item.fields)
  return item.options?.[0] ?? EMPTY_VALUES[item.type]
}

const EMPTY_VALUES = { string: "", number: 0, boolean: false }

/** Fill params with schema defaults, leaving template resolution to the adapter. */
export async function getParamsWithDefaults(
  dir: string,
  adapter: EmailAdapter,
  filename: string,
  params: Record<string, unknown>
): Promise<Record<string, unknown>> {
  if (!adapter.extractParams) return params
  const emailPath = findTemplatePath(dir, adapter, filename)
  if (!emailPath) return params
  return applyDefaults(await adapter.extractParams(emailPath), params)
}
