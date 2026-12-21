import { commentsBefore, descendants, extractDocTag, nodeText, parseSource } from "../../core/ast"
import { parseDefaultValue } from "../../core/params"
import type { ParamDef, ParamsSchema } from "../../types"

type ParamType = ParamDef["type"]

export async function extractJavaParams(filePath: string): Promise<ParamsSchema> {
  const { source, root } = await parseSource("java", filePath)
  const propsClass = descendants(root).find(
    (node) =>
      node.type === "class_declaration" &&
      nodeText(source, node.childForFieldName("name")) === "Props"
  )
  if (!propsClass) return {}

  const body = propsClass.namedChildren.find((node: any) => node.type === "class_body")
  if (!body) return {}

  const schema: ParamsSchema = {}
  for (const field of body.namedChildren.filter((node: any) => node.type === "field_declaration")) {
    const type = mapJavaType(nodeText(source, field.childForFieldName("type")))
    for (const declarator of field.namedChildren.filter(
      (node: any) => node.type === "variable_declarator"
    )) {
      const name = nodeText(source, declarator.childForFieldName("name")).trim()
      if (!name) continue

      const def: ParamDef = { type }
      const rawDefault = nodeText(source, declarator.childForFieldName("value"))
      if (rawDefault) {
        const value = parseDefaultValue(rawDefault, type)
        if (value !== undefined) def.default = value
      }

      const docs = commentsBefore(source, field)
      const exampleRaw = extractDocTag(docs, "example")
      if (exampleRaw !== undefined) {
        const value = parseDefaultValue(exampleRaw, type)
        if (value !== undefined) def.example = value
      }
      const defaultRaw = extractDocTag(docs, "default")
      if (defaultRaw !== undefined) {
        const value = parseDefaultValue(defaultRaw, type)
        if (value !== undefined) def.default = value
      }

      schema[name] = def
    }
  }

  return schema
}

function mapJavaType(raw: string): ParamType {
  const type = raw.trim().replace(/<.*$/, "")
  if (
    [
      "byte",
      "short",
      "int",
      "long",
      "float",
      "double",
      "Integer",
      "Long",
      "Float",
      "Double",
      "Number",
    ].includes(type)
  )
    return "number"
  if (["boolean", "Boolean"].includes(type)) return "boolean"
  return "string"
}
