import { commentsBefore, descendants, extractDocTag, nodeText, parseSource } from "../../core/ast"
import { parseDefaultValue } from "../../core/params"
import type { ParamDef, ParamsSchema } from "../../types"

type ParamType = ParamDef["type"]

export async function extractCsharpParams(filePath: string): Promise<ParamsSchema> {
  const { source, root } = await parseSource("csharp", filePath)
  const propsClass = descendants(root).find((node) => {
    if (node.type !== "class_declaration") return false
    return nodeText(source, node.childForFieldName("name")).endsWith("Props")
  })
  if (!propsClass) return {}

  const body = propsClass.namedChildren.find((node: any) => node.type === "declaration_list")
  if (!body) return {}

  const schema: ParamsSchema = {}
  for (const member of body.namedChildren.filter((node: any) => node.type === "property_declaration" || node.type === "field_declaration")) {
    const nameNode = member.childForFieldName("name")
    const name = lowerCamel(nodeText(source, nameNode).trim())
    if (!name) continue

    const type = mapCsharpType(nodeText(source, member.childForFieldName("type")))
    const def: ParamDef = { type }
    const raw = nodeText(source, member)
    const defaultMatch = raw.match(/=\s*([^;]+);?\s*$/)
    if (defaultMatch && !/^null!?$/.test(defaultMatch[1].trim())) {
      const value = parseDefaultValue(normalizeLiteral(defaultMatch[1]), type)
      if (value !== undefined) def.default = value
    }

    const docs = commentsBefore(source, member)
    const exampleRaw = extractDocTag(docs, "example")
    if (exampleRaw !== undefined) {
      const value = parseDefaultValue(normalizeLiteral(exampleRaw), type)
      if (value !== undefined) def.example = value
    }
    const defaultRaw = extractDocTag(docs, "default")
    if (defaultRaw !== undefined) {
      const value = parseDefaultValue(normalizeLiteral(defaultRaw), type)
      if (value !== undefined) def.default = value
    }

    schema[name] = def
  }

  return schema
}

function lowerCamel(value: string) {
  return value ? value.charAt(0).toLowerCase() + value.slice(1) : value
}

function normalizeLiteral(value: string) {
  return value.trim().replace(/\bTrue\b/g, "true").replace(/\bFalse\b/g, "false")
}

function mapCsharpType(raw: string): ParamType {
  const type = raw.trim().replace(/\?$/, "")
  if (["byte", "sbyte", "short", "ushort", "int", "uint", "long", "ulong", "float", "double", "decimal"].includes(type)) return "number"
  if (type === "bool" || type === "Boolean") return "boolean"
  return "string"
}
