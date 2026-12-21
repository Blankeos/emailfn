import {
  childrenOfType,
  commentsBefore,
  descendants,
  extractDocTag,
  firstChildOfType,
  nodeText,
  parseSource,
} from "../../core/ast"
import { parseDefaultValue } from "../../core/params"
import type { ParamDef, ParamsSchema } from "../../types"

type ParamType = ParamDef["type"]

export async function extractDartParams(filePath: string): Promise<ParamsSchema> {
  const { source, root } = await parseSource("dart", filePath)
  const propsClass = descendants(root).find(
    (node) =>
      node.type === "class_definition" &&
      nodeText(source, node.childForFieldName("name")).trim() === "Props"
  )
  if (!propsClass) return {}

  const schema: ParamsSchema = {}
  const classBody = firstChildOfType(propsClass, "class_body")
  if (!classBody) return schema

  for (const declaration of childrenOfType(classBody, "declaration")) {
    const typeNode = declaration.namedChildren.find((node: any) =>
      /type_identifier|generic_type/.test(node.type)
    )
    if (!typeNode) continue
    const type = mapDartType(nodeText(source, typeNode))
    const example = extractDocTag(commentsBefore(source, declaration), "example")

    for (const initialized of descendants(declaration).filter(
      (node) => node.type === "initialized_identifier"
    )) {
      const nameNode = initialized.namedChildren.find((node: any) => node.type === "identifier")
      const name = nodeText(source, nameNode).trim()
      if (!name) continue

      const def: ParamDef = { type }
      if (example !== undefined) {
        const value = parseDefaultValue(example, type)
        if (value !== undefined) def.example = value
      }
      schema[name] = def
    }
  }

  for (const [name, rawDefault] of extractConstructorDefaults(source, classBody)) {
    const def = schema[name]
    if (!def) continue
    const value = parseDefaultValue(rawDefault, def.type)
    if (value !== undefined) def.default = value
  }

  return schema
}

function extractConstructorDefaults(source: string, classBody: any) {
  const defaults = new Map<string, string>()
  for (const declaration of childrenOfType(classBody, "declaration")) {
    const constructors = descendants(declaration).filter(
      (node) =>
        node.type === "constructor_signature" || node.type === "constant_constructor_signature"
    )
    for (const ctor of constructors) {
      const containers = descendants(ctor).filter(
        (node) =>
          node.type === "formal_parameter_list" || node.type === "optional_formal_parameters"
      )
      for (const container of containers) {
        const children = container.namedChildren
        for (let i = 0; i < children.length; i++) {
          const parameter = children[i]
          if (parameter.type !== "formal_parameter") continue
          const nameNode = descendants(parameter).find((node) => node.type === "identifier")
          if (!nameNode) continue
          const valueNode = children[i + 1]
          if (!valueNode || valueNode.type === "formal_parameter") continue
          if (!source.slice(parameter.endIndex, valueNode.startIndex).includes("=")) continue
          defaults.set(nodeText(source, nameNode).trim(), nodeText(source, valueNode))
        }
      }
    }
  }
  return defaults
}

function mapDartType(raw: string): ParamType {
  const type = raw.replace(/[?\s]/g, "")
  if (["int", "double", "num"].includes(type)) return "number"
  if (type === "bool") return "boolean"
  return "string"
}
