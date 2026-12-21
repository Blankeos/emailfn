import { commentsBefore, descendants, extractDocTag, nodeText, parseSource } from "../../core/ast"
import { parseDefaultValue } from "../../core/params"
import type { ParamDef, ParamsSchema } from "../../types"

type ParamType = ParamDef["type"]

export async function extractRustParams(filePath: string): Promise<ParamsSchema> {
  const { source, root } = await parseSource("rust", filePath)
  const propsStruct = descendants(root).find(
    (node) =>
      node.type === "struct_item" &&
      nodeText(source, node.childForFieldName("name")).trim() === "Props"
  )
  if (!propsStruct) return {}

  const schema: ParamsSchema = {}
  for (const field of descendants(propsStruct).filter(
    (node) => node.type === "field_declaration"
  )) {
    const name = nodeText(source, field.childForFieldName("name")).trim()
    if (!name) continue
    const type = mapRustType(nodeText(source, field.childForFieldName("type")))
    const def: ParamDef = { type }
    let documented = field
    let sibling = field.previousNamedSibling
    while (sibling?.type === "attribute_item") {
      documented = sibling
      sibling = sibling.previousNamedSibling
    }
    const docs = commentsBefore(source, documented)

    const defaultRaw = extractDocTag(docs, "default")
    if (defaultRaw !== undefined) {
      const value = parseDefaultValue(defaultRaw, type)
      if (value !== undefined) def.default = value
    }

    const exampleRaw = extractDocTag(docs, "example")
    if (exampleRaw !== undefined) {
      const value = parseDefaultValue(exampleRaw, type)
      if (value !== undefined) def.example = value
    }

    schema[name] = def
  }

  return schema
}

function mapRustType(raw: string): ParamType {
  const type = raw.trim().replace(/\s/g, "")
  if (/^(?:u|i|f)(?:8|16|32|64|128|size)$/.test(type)) return "number"
  if (type === "bool") return "boolean"
  return "string"
}
