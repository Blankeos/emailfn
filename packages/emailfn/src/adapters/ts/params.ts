import { readFileSync } from "node:fs"
import { Project, SyntaxKind } from "ts-morph"
import type { ParamsSchema, ParamDef } from "../../types"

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
 * - Each property can have a `@default` JSDoc tag for the default value.
 * - Only flattened top-level properties are supported.
 *
 * ```ts
 * export type WelcomeEmailProps = {
 *   /** @default "Friend" * /
 *   firstName: string
 *   /** @default false * /
 *   newUser: boolean
 * }
 * ```
 */
export function extractParams(filePath: string): ParamsSchema {
  const project = getProject()
  const sourceText = readFileSync(filePath, "utf-8")
  const sourceFile = project.createSourceFile("__emailfn_temp__.ts", sourceText, { overwrite: true })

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

      // Extract @default from JSDoc
      let defaultValue: string | number | boolean | undefined
      const jsdocs = member.getJsDocs()
      for (const doc of jsdocs) {
        const tags = doc.getTags()
        for (const tag of tags) {
          if (tag.getTagName() === "default") {
            const raw = tag.getComment()?.toString().trim() ?? ""
            defaultValue = parseDefaultValue(raw, jsType)
          }
        }
      }

      const def: ParamDef = { type: jsType }
      if (defaultValue !== undefined) {
        def.default = defaultValue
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
  return "string"
}

function parseDefaultValue(raw: string, jsType: "string" | "number" | "boolean"): string | number | boolean {
  const trimmed = raw.trim()
  if (jsType === "boolean") {
    return trimmed === "true"
  }
  if (jsType === "number") {
    const num = Number(trimmed)
    return Number.isNaN(num) ? trimmed : num
  }
  // Allow either @default Friend or @default "Friend"
  return trimmed.replace(/^['\"]|['\"]$/g, "")
}
