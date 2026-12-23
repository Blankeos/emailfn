import {
  applyDocs,
  childrenOfType,
  commentsBefore,
  descendants,
  firstChildOfType,
  nodeText,
  parseSource,
} from "../../core/ast"
import type { ParamDef, ParamsSchema } from "../../types"
import { applyCodeDefault } from "../literals"

type ParamType = ParamDef["type"]

export type DartProps = {
  exists: boolean
  fields: { name: string; dartType: string; def: ParamDef }[]
}

export async function extractDartParams(filePath: string): Promise<ParamsSchema> {
  const { fields } = await readDartProps(filePath)
  return Object.fromEntries(fields.map((field) => [field.name, field.def]))
}

export async function readDartProps(filePath: string): Promise<DartProps> {
  const { source, root } = await parseSource("dart", filePath)
  const propsClass = descendants(root).find(
    (node) =>
      node.type === "class_definition" &&
      nodeText(source, node.childForFieldName("name")).trim() === "Props"
  )
  const classBody = propsClass && firstChildOfType(propsClass, "class_body")
  const fields: DartProps["fields"] = []
  if (!classBody) return { exists: Boolean(propsClass), fields }

  const defaults = extractConstructorDefaults(source, classBody)
  for (const declaration of childrenOfType(classBody, "declaration")) {
    const text = nodeText(source, declaration)
    if (/^\s*static\b/.test(text)) continue
    const typeNode = declaration.namedChildren.find((node: any) => node.type === "type_identifier")
    if (!typeNode) continue
    const isNullable = source[typeNode.endIndex] === "?"
    const dartType = nodeText(source, typeNode).trim()
    const type = mapDartType(dartType)
    if (!type) continue

    for (const initialized of descendants(declaration)) {
      if (initialized.type !== "initialized_identifier") continue
      const name = nodeText(source, firstChildOfType(initialized, "identifier")).trim()
      if (!name) continue

      const def: ParamDef = { type }
      const rawDefault = defaults.get(name)
      if (rawDefault !== undefined) applyCodeDefault(def, rawDefault, "dart")
      else if (isNullable) def.optional = true
      applyDocs(def, commentsBefore(source, declaration))
      if (def.default !== undefined) delete def.optional
      fields.push({ name, dartType, def })
    }
  }

  return { exists: true, fields }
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
          // Take the text up to the next parameter: operators split a value over several nodes.
          const next = children.slice(i + 1).find((node: any) => node.type === "formal_parameter")
          const end = next ? next.startIndex : container.endIndex
          defaults.set(
            nodeText(source, nameNode).trim(),
            source
              .slice(parameter.endIndex, end)
              .replace(/^\s*=\s*/, "")
              .replace(/[\s,}\]]*(?:(?:\/\/[^\n]*\s*)|(?:\/\*[\s\S]*?\*\/\s*))*$/, "")
              .replace(/,\s*(?:required\s*)?$/, "")
          )
        }
      }
    }
  }
  return defaults
}

/** Null for types the Variables panel cannot edit. */
function mapDartType(type: string): ParamType | null {
  if (["int", "double", "num"].includes(type)) return "number"
  if (type === "bool") return "boolean"
  return type === "String" ? "string" : null
}
