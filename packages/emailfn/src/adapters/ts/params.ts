import { readFileSync } from "node:fs"
import { Project, SyntaxKind } from "ts-morph"
import { parseDefaultValue } from "../../core/params"
import type { ParamDef, ParamsSchema } from "../../types"

// Reuse project across calls for performance
let _project: Project | null = null
function getProject(): Project {
  if (!_project) {
    _project = new Project({ useInMemoryFileSystem: true })
  }
  return _project
}

/**
 * Extract param schema from a .ts email template file.
 *
 * Contract:
 * - The file must export a `type` (not `interface`) matching `*Props`.
 * - Each property can have `@default` for runtime fallback and `@example` for UI seed values.
 * - Only flattened top-level properties are supported.
 *
 * ```ts
 * export type WelcomeEmailProps = {
 *   /** @example "Friend" * /
 *   firstName: string
 *   /** @default false * /
 *   newUser: boolean
 * }
 * ```
 */
export function extractParams(filePath: string): ParamsSchema {
  const project = getProject()
  const sourceText = readFileSync(filePath, "utf-8")
  const sourceFile = project.createSourceFile("__emailfn_temp__.ts", sourceText, {
    overwrite: true,
  })

  const schema: ParamsSchema = {}

  // Find all exported type alias declarations
  const typeAliases = sourceFile.getTypeAliases().filter((typeAlias) => typeAlias.isExported())

  for (const typeAlias of typeAliases) {
    const typeName = typeAlias.getName()
    if (!typeName.endsWith("Props")) continue

    const typeNode = typeAlias.getTypeNode()
    if (!typeNode || typeNode.getKind() !== SyntaxKind.TypeLiteral) continue

    const members = (typeNode as any).getMembers()
    for (const member of members) {
      if (member.getKind() !== SyntaxKind.PropertySignature) continue

      const propName = member.getName()
      const propType = member.getTypeNode()
      if (!propName || !propType) continue

      const tsType = propType.getText()
      const jsType = mapTsTypeToJs(tsType)

      // Extract description, @default and @example from JSDoc
      let defaultValue: string | number | boolean | undefined
      let exampleValue: string | number | boolean | undefined
      let description: string | undefined
      const jsdocs = member.getJsDocs()
      for (const doc of jsdocs) {
        const text = doc.getDescription().trim()
        if (text) description = text

        const tags = doc.getTags()
        for (const tag of tags) {
          if (tag.getTagName() === "default" || tag.getTagName() === "example") {
            const raw = tag.getComment()?.toString().trim() ?? ""
            const value = parseDefaultValue(raw, jsType)
            if (tag.getTagName() === "default") defaultValue = value
            if (tag.getTagName() === "example") exampleValue = value
          }
        }
      }

      const def: ParamDef = { type: jsType }
      if (defaultValue !== undefined) {
        def.default = defaultValue
      }
      if (exampleValue !== undefined) {
        def.example = exampleValue
      }
      if (description) {
        def.description = description
      }
      if (member.hasQuestionToken()) {
        def.optional = true
      }

      schema[propName] = def
    }
  }

  return schema
}

function mapTsTypeToJs(tsType: string): "string" | "number" | "boolean" {
  const t = tsType.trim()
  if (t === "string") return "string"
  if (t === "number") return "number"
  if (t === "boolean") return "boolean"

  const unwrapped = t.replace(/^\((.*)\)$/, "$1")
  const parts = unwrapped
    .split("|")
    .map((part) => part.trim())
    .filter((part) => part !== "null" && part !== "undefined")
  if (parts.length > 0 && parts.every((part) => part === parts[0])) {
    if (parts[0] === "string") return "string"
    if (parts[0] === "number") return "number"
    if (parts[0] === "boolean") return "boolean"
  }
  return "string"
}
