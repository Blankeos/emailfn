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

export async function extractCsharpParams(filePath: string): Promise<ParamsSchema> {
  const { source, root } = await parseSource("csharp", filePath)
  const props = descendants(root).find(
    (node) =>
      (node.type === "class_declaration" || node.type === "record_declaration") &&
      nodeText(source, node.childForFieldName("name")).endsWith("Props")
  )
  if (!props) return {}

  const schema: ParamsSchema = {}
  const add = (rawName: string, rawType: string, initializer: string | undefined, node: any) => {
    const type = mapCsharpType(rawType)
    if (!rawName || !type) return
    const def: ParamDef = { type }
    // `= null!` only silences the compiler; the value is still required.
    const isPlaceholder = /^(?:null|default)!$/.test(initializer?.trim() ?? "")
    if (initializer !== undefined && !isPlaceholder) applyCodeDefault(def, initializer, "csharp")
    else if (rawType.endsWith("?")) def.optional = true
    applyDocs(def, commentsBefore(source, node))
    if (def.default !== undefined) delete def.optional
    schema[rawName.charAt(0).toLowerCase() + rawName.slice(1)] = def
  }

  // Positional records: `public record WelcomeProps(string Name, int Count = 3)`
  for (const parameter of firstChildOfType(props, "parameter_list")?.namedChildren ?? []) {
    if (parameter.type !== "parameter") continue
    const nameNode = parameter.childForFieldName("name")
    const initializer = nameNode && source.slice(nameNode.endIndex, parameter.endIndex)
    add(
      nodeText(source, nameNode),
      nodeText(source, parameter.childForFieldName("type")).trim(),
      initializer?.includes("=") ? initializer.replace(/^\s*=/, "") : undefined,
      parameter
    )
  }

  for (const member of firstChildOfType(props, "declaration_list")?.namedChildren ?? []) {
    if (/\b(?:static|const|readonly|private|protected)\b/.test(modifiersOf(source, member)))
      continue

    if (member.type === "property_declaration") {
      const accessors = nodeText(source, firstChildOfType(member, "accessor_list"))
      // Computed and get-only properties cannot be assigned.
      if (!/\b(?:set|init)\b/.test(accessors)) continue
      const value = member.childForFieldName("value")
      add(
        nodeText(source, member.childForFieldName("name")),
        nodeText(source, member.childForFieldName("type")).trim(),
        value ? nodeText(source, value) : undefined,
        member
      )
    } else if (member.type === "field_declaration") {
      const declaration = firstChildOfType(member, "variable_declaration")
      if (!declaration) continue
      const rawType = nodeText(source, declaration.childForFieldName("type")).trim()
      for (const declarator of declaration.namedChildren) {
        if (declarator.type !== "variable_declarator") continue
        const [name, ...rest] = nodeText(source, declarator).split("=")
        add(name.trim(), rawType, rest.length > 0 ? rest.join("=") : undefined, member)
      }
    }
  }

  return schema
}

function modifiersOf(source: string, member: any) {
  return member.namedChildren
    .filter((node: any) => node.type === "modifier")
    .map((node: any) => nodeText(source, node))
    .join(" ")
}

/** Null for types the Variables panel cannot edit; those members keep their C# value. */
function mapCsharpType(raw: string): ParamType | null {
  const type = raw.replace(/\?$/, "")
  if (
    /^(?:s?byte|u?short|u?int|u?long|float|double|decimal|U?Int(?:16|32|64)|Single|Double|Decimal)$/.test(
      type
    )
  )
    return "number"
  if (type === "bool" || type === "Boolean") return "boolean"
  if (type === "string" || type === "String") return "string"
  return null
}
