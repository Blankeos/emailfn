import {
  applyDocs,
  commentsBefore,
  descendants,
  firstChildOfType,
  nodeText,
  parseSource,
} from "../../core/ast"
import type { ParamDef, ParamsSchema } from "../../types"

type ParamType = ParamDef["type"]

export async function extractRustParams(filePath: string): Promise<ParamsSchema> {
  const { source, root } = await parseSource("rust", filePath)
  const propsStruct = descendants(root).find(
    (node) =>
      node.type === "struct_item" &&
      nodeText(source, node.childForFieldName("name")).trim() === "Props"
  )
  const fields = propsStruct && firstChildOfType(propsStruct, "field_declaration_list")
  if (!propsStruct || !fields) return {}

  const structAttributes = attributesBefore(source, propsStruct).text
  const renameAll = structAttributes.match(/rename_all\s*=\s*"([^"]+)"/)?.[1]
  const structDefault = /serde\([^)]*\bdefault\b/.test(structAttributes)

  const schema: ParamsSchema = {}
  for (const field of fields.namedChildren) {
    if (field.type !== "field_declaration") continue
    const fieldName = nodeText(source, field.childForFieldName("name")).trim()
    const rawType = nodeText(source, field.childForFieldName("type")).replace(/\s/g, "")
    const inner = rawType.match(/^(?:std::option::)?Option<(.*)>$/)?.[1]
    const type = mapRustType(inner ?? rawType)
    if (!fieldName || !type) continue

    const attributes = attributesBefore(source, field)
    const rename = attributes.text.match(/\brename\s*=\s*"([^"]+)"/)?.[1]
    const def: ParamDef = { type }
    applyDocs(def, commentsBefore(source, attributes.first))
    const hasSerdeDefault = structDefault || /serde\([^)]*\bdefault\b/.test(attributes.text)
    if (def.default === undefined && (inner !== undefined || hasSerdeDefault)) def.optional = true

    schema[rename ?? applyRenameAll(fieldName, renameAll)] = def
  }

  return schema
}

function attributesBefore(source: string, node: any) {
  let first = node
  let text = ""
  while (first.previousNamedSibling?.type === "attribute_item") {
    first = first.previousNamedSibling
    text += nodeText(source, first)
  }
  return { first, text }
}

/** Mirror serde's most common `rename_all` rules so param names match the JSON it expects. */
function applyRenameAll(name: string, rule: string | undefined) {
  if (rule === "camelCase") return name.replace(/_(\w)/g, (_, char) => char.toUpperCase())
  if (rule === "PascalCase") return name.replace(/(?:^|_)(\w)/g, (_, char) => char.toUpperCase())
  if (rule === "kebab-case") return name.replaceAll("_", "-")
  return name
}

/** Null for types the Variables panel cannot edit. */
function mapRustType(type: string): ParamType | null {
  if (/^(?:[ui](?:8|16|32|64|128|size)|f32|f64)$/.test(type)) return "number"
  if (type === "bool") return "boolean"
  return /^(?:String|&(?:'\w+)?str|(?:std::borrow::)?Cow<.*str>|Box<str>)$/.test(type)
    ? "string"
    : null
}
