import { descendants, nodeText, parseSource, splitTopLevel } from "../../core/ast"
import { parseDefaultValue } from "../../core/params"
import type { ParamDef, ParamsSchema } from "../../types"

export async function extractRubyParams(filePath: string): Promise<ParamsSchema> {
  const { source, root } = await parseSource("ruby", filePath)
  const renderMethod = descendants(root).find(
    (node) =>
      node.type === "method" && nodeText(source, node.childForFieldName("name")).trim() === "render"
  )
  if (!renderMethod) return {}

  const paramsNode =
    renderMethod.childForFieldName("parameters") ??
    renderMethod.namedChildren.find((node: any) => node.type === "method_parameters")
  const header = nodeText(source, paramsNode).replace(/^\(|\)$/g, "")
  if (!header || /^\s*props\s*$/.test(header.trim())) return {}

  const schema: ParamsSchema = {}
  const examples = extractEmailfnExamples(source)

  for (const param of splitTopLevel(header)) {
    const part = param.trim()
    if (!part || part.startsWith("**") || part.startsWith("*")) continue
    const match = part.match(/^(\w+):\s*(.*)$/)
    if (!match) continue
    const [, name, rawDefault] = match
    const exampleRaw = examples[name]
    const type = rawDefault.trim()
      ? inferLiteralType(rawDefault)
      : exampleRaw
        ? inferLiteralType(exampleRaw)
        : "string"
    const def: ParamDef = { type }
    if (rawDefault.trim()) {
      const value = parseDefaultValue(rawDefault, type)
      if (value !== undefined) def.default = value
    }
    if (exampleRaw !== undefined) {
      const example = parseDefaultValue(exampleRaw, type)
      if (example !== undefined) def.example = example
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

function inferLiteralType(raw: string): ParamDef["type"] {
  const value = raw.trim()
  if (value === "true" || value === "false") return "boolean"
  if (/^-?\d+(?:\.\d+)?$/.test(value)) return "number"
  return "string"
}
