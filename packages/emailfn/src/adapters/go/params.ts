import { basename, extname } from "node:path"
import { commentsBefore, descendants, extractDocTag, nodeText, parseSource } from "../../core/ast"
import { parseDefaultValue } from "../../core/params"
import type { ParamDef, ParamsSchema } from "../../types"
import { pascalCase } from "../harness"

type ParamType = ParamDef["type"]

export async function extractGoParams(filePath: string): Promise<ParamsSchema> {
  const { source, root } = await parseSource("go", filePath)
  const propsType = findGoRenderPropsTypeFromAst(source, root, filePath)
  const typeSpec = descendants(root).find(
    (node) =>
      node.type === "type_spec" &&
      nodeText(source, node.childForFieldName("name")).trim() === propsType
  )
  if (!typeSpec) return {}

  const schema: ParamsSchema = {}
  for (const field of descendants(typeSpec).filter((node) => node.type === "field_declaration")) {
    const nameNode =
      field.childForFieldName("name") ??
      field.namedChildren.find((node: any) => node.type === "field_identifier")
    const rawFieldName = nodeText(source, nameNode).trim()
    if (!rawFieldName) continue

    const raw = nodeText(source, field)
    const tag = raw.match(/`([^`]*)`/)?.[1] ?? ""
    const name = extractGoTag(tag, "json")?.split(",")[0] || lowerFirst(rawFieldName)
    if (name === "-") continue

    const typeNode =
      field.childForFieldName("type") ??
      field.namedChildren.find(
        (node: any) => node.type !== "field_identifier" && node.type !== "raw_string_literal"
      )
    const type = mapGoType(nodeText(source, typeNode))
    const def: ParamDef = { type }

    const defaultRaw =
      extractGoTag(tag, "default") ?? extractDocTag(commentsBefore(source, field), "default")
    if (defaultRaw !== undefined) {
      const value = parseDefaultValue(defaultRaw, type)
      if (value !== undefined) def.default = value
    }

    const exampleRaw =
      extractGoTag(tag, "example") ?? extractDocTag(commentsBefore(source, field), "example")
    if (exampleRaw !== undefined) {
      const value = parseDefaultValue(exampleRaw, type)
      if (value !== undefined) def.example = value
    }

    schema[name] = def
  }

  return schema
}

export async function findGoRenderPropsType(filePath: string, renderName: string) {
  const { source, root } = await parseSource("go", filePath)
  return findGoRenderPropsTypeFromAst(source, root, filePath, renderName)
}

function findGoRenderPropsTypeFromAst(
  source: string,
  root: any,
  filePath: string,
  explicitRenderName?: string
) {
  const template = basename(filePath, extname(filePath))
  const renderName = explicitRenderName ?? `Render${pascalCase(template)}`
  const fn = descendants(root).find(
    (node) =>
      node.type === "function_declaration" &&
      nodeText(source, node.childForFieldName("name")).trim() === renderName
  )
  const param = fn ? descendants(fn).find((node) => node.type === "parameter_declaration") : null
  const typeNode =
    param?.childForFieldName("type") ??
    param?.namedChildren.find((node: any) => node.type === "type_identifier")
  return nodeText(source, typeNode).trim() || "Props"
}

function extractGoTag(tag: string, key: string) {
  return tag.match(new RegExp(`${key}:"([^"]*)"`))?.[1]
}

function lowerFirst(value: string) {
  return value.charAt(0).toLowerCase() + value.slice(1)
}

function mapGoType(raw: string): ParamType {
  const type = raw.trim().replace(/^\*/, "")
  if (/^(?:u?int(?:8|16|32|64)?|float32|float64)$/.test(type)) return "number"
  if (type === "bool") return "boolean"
  return "string"
}
