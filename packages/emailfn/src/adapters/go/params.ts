import {
  applyDocs,
  childrenOfType,
  commentsBefore,
  descendants,
  firstChildOfType,
  nodeText,
  parseSource,
} from "../../core/ast"
import { parseDefaultValue } from "../../core/params"
import type { ParamDef, ParamsSchema } from "../../types"
import { pascalCase, templateNameFromPath } from "../harness"

type ParamType = ParamDef["type"]

export type GoRender = {
  name: string
  found: boolean
  /** Type of the props argument, or null when render takes no arguments. */
  propsType: string | null
  returnsError: boolean
}

export async function extractGoParams(filePath: string): Promise<ParamsSchema> {
  const { source, root } = await parseSource("go", filePath)
  const propsType = findRender(source, root, filePath).propsType?.replace(/^\*/, "")
  const typeSpec = descendants(root).find(
    (node) =>
      node.type === "type_spec" &&
      nodeText(source, node.childForFieldName("name")).trim() === propsType
  )
  const struct = typeSpec?.childForFieldName("type")
  const fields = struct && firstChildOfType(struct, "field_declaration_list")
  if (!fields) return {}

  const schema: ParamsSchema = {}
  for (const field of childrenOfType(fields, "field_declaration")) {
    const rawType = nodeText(source, field.childForFieldName("type")).trim()
    const type = mapGoType(rawType)
    if (!type) continue

    const tag = nodeText(source, field.childForFieldName("tag"))
    const jsonName = extractGoTag(tag, "json")
    if (jsonName === "-") continue

    // One declaration can name several fields: `First, Last string`
    for (const nameNode of childrenOfType(field, "field_identifier")) {
      const fieldName = nodeText(source, nameNode)
      // encoding/json cannot fill unexported fields.
      if (!/^\p{Lu}/u.test(fieldName)) continue

      const def: ParamDef = { type }
      applyDocs(def, commentsBefore(source, field))
      const fallback = parseDefaultValue(extractGoTag(tag, "default") ?? "", type)
      if (fallback !== undefined) def.default = fallback
      const example = parseDefaultValue(extractGoTag(tag, "example") ?? "", type)
      if (example !== undefined) def.example = example
      if (rawType.startsWith("*") && def.default === undefined) def.optional = true

      const name = jsonName?.split(",")[0] || fieldName.charAt(0).toLowerCase() + fieldName.slice(1)
      schema[name] = def
    }
  }

  return schema
}

export async function readGoRender(filePath: string): Promise<GoRender> {
  const { source, root } = await parseSource("go", filePath)
  return findRender(source, root, filePath)
}

function findRender(source: string, root: any, filePath: string): GoRender {
  const name = `Render${pascalCase(templateNameFromPath(filePath))}`
  const fn = childrenOfType(root, "function_declaration").find(
    (node) => nodeText(source, node.childForFieldName("name")) === name
  )
  if (!fn) return { name, found: false, propsType: null, returnsError: true }

  const parameters = fn.childForFieldName("parameters")
  const parameter = parameters && firstChildOfType(parameters, "parameter_declaration")
  return {
    name,
    found: true,
    propsType: parameter ? nodeText(source, parameter.childForFieldName("type")).trim() : null,
    returnsError: /\berror\b/.test(nodeText(source, fn.childForFieldName("result"))),
  }
}

function extractGoTag(tag: string, key: string) {
  return tag.match(new RegExp(`(?:^|[\`\\s])${key}:"([^"]*)"`))?.[1]
}

/** Null for types the Variables panel cannot edit; those fields keep their zero value. */
function mapGoType(raw: string): ParamType | null {
  const type = raw.replace(/^\*/, "")
  if (/^(?:u?int(?:8|16|32|64)?|float32|float64|byte)$/.test(type)) return "number"
  if (type === "bool") return "boolean"
  if (/^(?:\[|map\b|struct\b|func\b|chan\b|interface\b|any$|time\.)/.test(type)) return null
  return "string"
}
