import { descendants, nodeText, parseSource, splitTopLevel } from "../../core/ast"
import { parseDefaultValue } from "../../core/params"
import type { ParamDef, ParamsSchema } from "../../types"
import { normalizeBoolLiterals } from "../literals"

type ParamType = ParamDef["type"]

export async function extractPhpParams(filePath: string): Promise<ParamsSchema> {
  const { source, root } = await parseSource("php", filePath)
  const renderFn = descendants(root).find(
    (node) =>
      node.type === "function_definition" &&
      nodeText(source, node.childForFieldName("name")) === "render"
  )
  if (!renderFn) return {}

  const paramsNode =
    renderFn.childForFieldName("parameters") ??
    renderFn.namedChildren.find((node: any) => node.type === "formal_parameters")
  const header = nodeText(source, paramsNode).replace(/^\(|\)$/g, "")
  if (!header || /^\s*\$?props\s*$/.test(header)) return {}

  const examples = extractEmailfnTags(source, "example")
  const docDefaults = extractEmailfnTags(source, "default")
  const schema: ParamsSchema = {}

  for (const param of splitTopLevel(header)) {
    const part = param.trim()
    if (!part) continue
    const match = part.match(/^(?:([^$=]+?)\s+)?\$(\w+)\s*(?:=\s*(.+))?$/)
    if (!match) continue
    const [, rawType = "string", name, rawDefault] = match
    const type = mapPhpType(rawType)
    const def: ParamDef = { type }

    const defaultRaw = rawDefault ?? docDefaults[name]
    if (defaultRaw !== undefined && !isNullLiteral(defaultRaw)) {
      const value = parseDefaultValue(normalizeBoolLiterals(defaultRaw, true), type)
      if (value !== undefined) def.default = value
    }

    const exampleRaw = examples[name]
    if (exampleRaw !== undefined && !isNullLiteral(exampleRaw)) {
      const value = parseDefaultValue(normalizeBoolLiterals(exampleRaw, true), type)
      if (value !== undefined) def.example = value
    }

    schema[name] = def
  }

  return schema
}

/** In PHP a `null` default means "no value", so it should not become the string "null". */
function isNullLiteral(raw: string) {
  return /^null$/i.test(raw.trim())
}

function extractEmailfnTags(source: string, tag: "default" | "example") {
  const values: Record<string, string> = {}
  const pattern = new RegExp(`^\\s*(?://|#)\\s*emailfn:\\s*(\\w+)\\s+@${tag}\\s+(.+)$`, "gm")
  for (const match of source.matchAll(pattern)) values[match[1]] = match[2].trim()
  return values
}

function mapPhpType(raw: string): ParamType {
  const type = raw.trim().replace(/^\?/, "").replace(/^\\/, "").toLowerCase()
  if (["int", "float", "double"].includes(type)) return "number"
  if (type === "bool" || type === "boolean") return "boolean"
  return "string"
}
