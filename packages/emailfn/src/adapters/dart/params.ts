import { childrenOfType, commentsBefore, descendants, extractDocTag, firstChildOfType, nodeText, parseSource } from "../../core/ast"
import { parseDefaultValue } from "../../core/params"
import type { ParamDef, ParamsSchema } from "../../types"

type ParamType = ParamDef["type"]

export async function extractDartParams(filePath: string): Promise<ParamsSchema> {
  const { source, root } = await parseSource("dart", filePath)
  const propsClass = descendants(root).find(
    (node) => node.type === "class_definition" && nodeText(source, node.childForFieldName("name")).trim() === "Props"
  )
  if (!propsClass) return {}

  const schema: ParamsSchema = {}
  const classBody = firstChildOfType(propsClass, "class_body")
  if (!classBody) return schema

  for (const declaration of childrenOfType(classBody, "declaration")) {
    const initialized = descendants(declaration).find((node) => node.type === "initialized_identifier")
    const typeNode = declaration.namedChildren.find((node: any) => /type_identifier|generic_type/.test(node.type))
    if (!initialized || !typeNode) continue
    const nameNode = initialized.namedChildren.find((node: any) => node.type === "identifier")
    const name = nodeText(source, nameNode).trim()
    if (!name) continue
    const type = mapDartType(nodeText(source, typeNode))
    const def: ParamDef = { type }
    const example = extractDocTag(commentsBefore(source, declaration), "example")
    if (example !== undefined) {
      const value = parseDefaultValue(example, type)
      if (value !== undefined) def.example = value
    }
    schema[name] = def
  }

  for (const declaration of childrenOfType(classBody, "declaration")) {
    if (!nodeText(source, declaration).includes("Props")) continue
    const raw = nodeText(source, declaration)
    for (const match of raw.matchAll(/this\.(\w+)\s*=\s*([^,}\n]+)/g)) {
      const [, name, rawDefault] = match
      const def = schema[name]
      if (!def) continue
      const value = parseDefaultValue(rawDefault, def.type)
      if (value !== undefined) def.default = value
    }
  }

  return schema
}

function mapDartType(raw: string): ParamType {
  const type = raw.replace(/[?\s]/g, "")
  if (["int", "double", "num"].includes(type)) return "number"
  if (type === "bool") return "boolean"
  return "string"
}
