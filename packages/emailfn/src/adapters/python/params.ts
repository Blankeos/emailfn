import { descendants, nodeText, parseSource, splitTopLevel } from "../../core/ast"
import { parseDefaultValue } from "../../core/params"
import type { ParamDef, ParamsSchema } from "../../types"
import { applyCodeDefault, inferLiteralType } from "../literals"

type ParamType = ParamDef["type"]

export async function extractPythonParams(filePath: string): Promise<ParamsSchema> {
  const { source, root } = await parseSource("python", filePath)
  const renderFn = descendants(root).find(
    (node) =>
      node.type === "function_definition" &&
      nodeText(source, node.childForFieldName("name")).trim() === "render"
  )
  if (!renderFn) return {}

  const paramsNode =
    renderFn.childForFieldName("parameters") ??
    renderFn.namedChildren.find((node: any) => node.type === "parameters")
  const header = nodeText(source, paramsNode).replace(/^\(|\)$/g, "")
  if (!header || /^\s*props\s*(?::[^=]+)?\s*$/.test(header.trim())) return {}

  const schema: ParamsSchema = {}
  const exampleDocs = extractEmailfnExamples(source)

  for (const param of splitTopLevel(header)) {
    const part = param.trim()
    if (!part || part === "*" || part.startsWith("**") || part.startsWith("*")) continue
    const match = part.match(/^(\w+)\s*(?::\s*([^=]+?))?\s*(?:=\s*(.+))?$/)
    if (!match) continue
    const [, name, rawType, rawDefault] = match
    if (name === "self") continue

    const type = rawType
      ? mapPythonType(rawType)
      : inferLiteralType(rawDefault ?? exampleDocs[name] ?? "", "python")
    if (!type) continue
    const def: ParamDef = { type }
    if (rawDefault !== undefined) applyCodeDefault(def, rawDefault, "python")
    const example = parseDefaultValue(exampleDocs[name] ?? "", type)
    if (example !== undefined) def.example = example
    schema[name] = def
  }

  return schema
}

function extractEmailfnExamples(source: string) {
  const examples: Record<string, string> = {}
  for (const match of source.matchAll(/^\s*#\s*emailfn:\s*(\w+)\s+@example\s+(.+)$/gm)) {
    examples[match[1]] = match[2].trim()
  }
  return examples
}

/** Null for types the Variables panel cannot edit; those params keep their Python default. */
function mapPythonType(raw: string): ParamType | null {
  const types = raw
    .replace(/['"\s]/g, "")
    .replace(/^(?:typing\.)?(?:Optional|Union)\[(.*)\]$/, "$1")
    .split(/[|,]/)
  if (types.includes("str") || types.includes("Any")) return "string"
  if (types.includes("int") || types.includes("float")) return "number"
  if (types.includes("bool")) return "boolean"
  return null
}
