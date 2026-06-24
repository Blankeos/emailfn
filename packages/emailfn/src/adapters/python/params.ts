import { descendants, extractDocTag, nodeText, parseSource, splitTopLevel } from "../../core/ast"
import { parseDefaultValue } from "../../core/params"
import type { ParamDef, ParamsSchema } from "../../types"

type ParamType = ParamDef["type"]

export async function extractPythonParams(filePath: string): Promise<ParamsSchema> {
  const { source, root } = await parseSource("python", filePath)
  const renderFn = descendants(root).find(
    (node) => node.type === "function_definition" && nodeText(source, node.childForFieldName("name")).trim() === "render"
  )
  if (!renderFn) return {}

  const paramsNode = renderFn.childForFieldName("parameters") ?? renderFn.namedChildren.find((node: any) => node.type === "parameters")
  const header = nodeText(source, paramsNode).replace(/^\(|\)$/g, "")
  if (!header || /^\s*props\s*(?::[^=]+)?\s*$/.test(header.trim())) return {}

  const schema: ParamsSchema = {}
  const exampleDocs = extractEmailfnExamples(source)

  for (const param of splitTopLevel(header)) {
    const part = param.trim()
    if (!part || part === "*" || part.startsWith("**") || part.startsWith("*")) continue
    const match = part.match(/^(\w+)\s*(?::\s*([^=]+?))?\s*(?:=\s*(.+))?$/)
    if (!match) continue
    const [, name, rawType = "str", rawDefault] = match
    if (name === "self") continue

    const type = mapPythonType(rawType)
    const def: ParamDef = { type }
    if (rawDefault !== undefined) {
      const value = parseDefaultValue(rawDefault.replace(/\bTrue\b/g, "true").replace(/\bFalse\b/g, "false"), type)
      if (value !== undefined) def.default = value
    }
    const exampleRaw = exampleDocs[name]
    if (exampleRaw !== undefined) {
      const value = parseDefaultValue(exampleRaw.replace(/\bTrue\b/g, "true").replace(/\bFalse\b/g, "false"), type)
      if (value !== undefined) def.example = value
    }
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

function mapPythonType(raw: string): ParamType {
  const type = raw.trim().replace(/['"]/g, "")
  if (["int", "float"].includes(type)) return "number"
  if (type === "bool") return "boolean"
  return "string"
}
