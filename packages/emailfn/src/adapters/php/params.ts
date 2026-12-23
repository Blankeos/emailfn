import { descendants, nodeText, parseSource, splitTopLevel } from "../../core/ast"
import { parseDefaultValue } from "../../core/params"
import type { ParamDef, ParamsSchema } from "../../types"
import { applyCodeDefault, inferLiteralType } from "../literals"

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
    const [, rawType, name, rawDefault] = match
    const hint = rawDefault ?? examples[name] ?? docDefaults[name] ?? ""
    const type = rawType ? mapPhpType(rawType) : inferLiteralType(hint, "php")
    if (!type) continue
    const def: ParamDef = { type }

    if (rawDefault !== undefined) applyCodeDefault(def, rawDefault, "php")
    else if (docDefaults[name] !== undefined) {
      const value = parseDefaultValue(docDefaults[name], type)
      if (value !== undefined) def.default = value
    }

    const example = parseDefaultValue(examples[name] ?? "", type)
    if (example !== undefined) def.example = example

    schema[name] = def
  }

  return schema
}

function extractEmailfnTags(source: string, tag: "default" | "example") {
  const values: Record<string, string> = {}
  const pattern = new RegExp(`^\\s*(?://|#)\\s*emailfn:\\s*(\\w+)\\s+@${tag}\\s+(.+)$`, "gm")
  for (const match of source.matchAll(pattern)) values[match[1]] = match[2].trim()
  return values
}

/** Null for types the Variables panel cannot edit; those params keep their PHP default. */
function mapPhpType(raw: string): ParamType | null {
  const types = raw
    .toLowerCase()
    .replace(/^\?/, "")
    .split("|")
    .map((part) => part.trim().replace(/^\\/, ""))
  if (types.includes("string") || types.includes("mixed")) return "string"
  if (types.some((type) => ["int", "float", "double"].includes(type))) return "number"
  if (types.some((type) => ["bool", "boolean"].includes(type))) return "boolean"
  return null
}
