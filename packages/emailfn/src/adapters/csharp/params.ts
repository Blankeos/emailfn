import { commentsBefore, descendants, extractDocTag, nodeText, parseSource } from "../../core/ast"
import { parseDefaultValue } from "../../core/params"
import type { ParamDef, ParamsSchema } from "../../types"
import { normalizeBoolLiterals } from "../literals"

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
  for (const member of body.namedChildren.filter(
    (node: any) => node.type === "property_declaration" || node.type === "field_declaration"
  )) {
    const docs = commentsBefore(source, member)
    const exampleRaw = extractDocTag(docs, "example")
    const defaultRaw = extractDocTag(docs, "default")

    for (const entry of csharpMemberEntries(source, member)) {
      const name = lowerCamel(entry.name.trim())
      if (!name) continue

      const type = mapCsharpType(entry.typeRaw)
      const def: ParamDef = { type }
      if (entry.valueText !== undefined) {
        const value = parseLiteral(entry.valueText, type)
        if (value !== undefined) def.default = value
      }
      if (exampleRaw !== undefined) {
        const value = parseLiteral(exampleRaw, type)
        if (value !== undefined) def.example = value
      }
      if (defaultRaw !== undefined) {
        const value = parseLiteral(defaultRaw, type)
        if (value !== undefined) def.default = value
      }

      schema[name] = def
    }
  }

  return schema
}

function csharpMemberEntries(source: string, member: any) {
  if (member.type === "property_declaration") {
    const nameNode = member.childForFieldName("name")
    const typeNode = member.childForFieldName("type")
    const valueNode = member.childForFieldName("value")
    if (!nameNode) return []
    return [
      {
        name: nodeText(source, nameNode),
        typeRaw: nodeText(source, typeNode),
        valueText:
          valueNode && valueNode.type !== "arrow_expression_clause"
            ? nodeText(source, valueNode)
            : undefined,
      },
    ]
  }

  if (member.type === "field_declaration") {
    const declaration = member.namedChildren.find(
      (node: any) => node.type === "variable_declaration"
    )
    if (!declaration) return []
    const typeRaw = nodeText(source, declaration.childForFieldName("type"))
    return declaration.namedChildren
      .filter((node: any) => node.type === "variable_declarator")
      .flatMap((declarator: any) => {
        const nameNode = declarator.childForFieldName("name")
        if (!nameNode) return []
        const children = declarator.namedChildren
        const nameIndex = children.findIndex(
          (node: any) =>
            node.startIndex === nameNode.startIndex && node.endIndex === nameNode.endIndex
        )
        const valueNode = nameIndex >= 0 ? children[nameIndex + 1] : undefined
        return [
          {
            name: nodeText(source, nameNode),
            typeRaw,
            valueText: valueNode ? nodeText(source, valueNode) : undefined,
          },
        ]
      })
  }

  return []
}

function parseLiteral(raw: string, type: ParamType) {
  const trimmed = raw.trim()
  if (!trimmed || /^null!?$/.test(trimmed)) return undefined
  return parseDefaultValue(normalizeBoolLiterals(trimmed), type)
}

function lowerCamel(value: string) {
  return value ? value.charAt(0).toLowerCase() + value.slice(1) : value
}

function mapCsharpType(raw: string): ParamType {
  const type = raw.trim().replace(/\?$/, "")
  if (
    [
      "byte",
      "sbyte",
      "short",
      "ushort",
      "int",
      "uint",
      "long",
      "ulong",
      "float",
      "double",
      "decimal",
    ].includes(type)
  )
    return "number"
  if (type === "bool" || type === "Boolean") return "boolean"
  return "string"
}
