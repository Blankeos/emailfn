import {
  applyDocs,
  commentsBefore,
  descendants,
  firstChildOfType,
  nodeText,
  parseSource,
} from "../../core/ast"
import type { ParamDef, ParamsSchema } from "../../types"
import { applyCodeDefault } from "../literals"

type ParamType = ParamDef["type"]

export type JavaProps = {
  isRecord: boolean
  fields: { name: string; javaType: string; def: ParamDef }[]
}

export async function extractJavaParams(filePath: string): Promise<ParamsSchema> {
  const { fields } = await readJavaProps(filePath)
  return Object.fromEntries(fields.map((field) => [field.name, field.def]))
}

export async function readJavaProps(filePath: string): Promise<JavaProps> {
  const { source, root } = await parseSource("java", filePath)
  const props = descendants(root).find(
    (node) =>
      (node.type === "class_declaration" || node.type === "record_declaration") &&
      nodeText(source, node.childForFieldName("name")) === "Props"
  )
  const isRecord = props?.type === "record_declaration"
  const fields: JavaProps["fields"] = []
  if (!props) return { isRecord, fields }

  if (isRecord) {
    const parameters = props.childForFieldName("parameters")
    for (const node of parameters?.namedChildren ?? []) {
      if (node.type !== "formal_parameter") continue
      const javaType = nodeText(source, node.childForFieldName("type")).trim()
      // Every record component has to be passed, so unsupported types cannot be skipped here.
      const def: ParamDef = { type: mapJavaType(javaType) ?? "string" }
      applyDocs(def, commentsBefore(source, node))
      fields.push({ name: nodeText(source, node.childForFieldName("name")), javaType, def })
    }
    return { isRecord, fields }
  }

  const body = firstChildOfType(props, "class_body")
  for (const field of body?.namedChildren ?? []) {
    if (field.type !== "field_declaration") continue
    const modifiers = nodeText(source, firstChildOfType(field, "modifiers"))
    if (/\b(?:static|private|final)\b/.test(modifiers)) continue

    const javaType = nodeText(source, field.childForFieldName("type")).trim()
    const type = mapJavaType(javaType)
    if (!type) continue

    for (const declarator of field.namedChildren) {
      if (declarator.type !== "variable_declarator") continue
      const def: ParamDef = { type }
      const initializer = declarator.childForFieldName("value")
      if (initializer) applyCodeDefault(def, nodeText(source, initializer), "java")
      applyDocs(def, commentsBefore(source, field))
      fields.push({ name: nodeText(source, declarator.childForFieldName("name")), javaType, def })
    }
  }

  return { isRecord, fields }
}

/** Null for types the Variables panel cannot edit; those fields keep their Java value. */
function mapJavaType(raw: string): ParamType | null {
  if (/^(?:byte|short|int|long|float|double|Byte|Short|Integer|Long|Float|Double)$/.test(raw))
    return "number"
  if (raw === "boolean" || raw === "Boolean") return "boolean"
  if (raw === "String" || raw === "CharSequence") return "string"
  return null
}
