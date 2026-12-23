import { readFileSync } from "node:fs"
import {
  type ArrowFunction,
  type FunctionDeclaration,
  type FunctionExpression,
  Node,
  Project,
  type PropertySignature,
  type SourceFile,
  type TypeNode,
} from "ts-morph"
import { parseDefaultValue } from "../../core/params"
import type { ParamDef, ParamsSchema } from "../../types"

type RenderFunction = FunctionDeclaration | ArrowFunction | FunctionExpression
type ParamType = Pick<ParamDef, "type" | "options">

// Reuse project across calls for performance
let _project: Project | null = null
function getProject(): Project {
  _project ??= new Project({ useInMemoryFileSystem: true })
  return _project
}

/**
 * Extract the param schema from a .ts email template file.
 *
 * The props come from the default export's first argument: a `type`, an `interface`, or an inline
 * object type in the same file. When the function is untyped, every exported `*Props` type is used.
 *
 * `@default` is a runtime fallback and `@example` seeds the UI. Only top-level properties count.
 */
export function extractParams(filePath: string): ParamsSchema {
  const sourceFile = getProject().createSourceFile(
    "__emailfn_temp__.ts",
    readFileSync(filePath, "utf-8"),
    { overwrite: true }
  )

  const argument = findRenderFunction(sourceFile)?.getParameters()[0]?.getTypeNode()
  let members = argument ? membersOf(argument) : []
  if (members.length === 0) {
    members = sourceFile
      .getTypeAliases()
      .filter((alias) => alias.isExported() && alias.getName().endsWith("Props"))
      .flatMap((alias) => membersOf(alias.getTypeNode()))
  }

  const schema: ParamsSchema = {}
  for (const member of members) {
    const def = describeMember(member)
    if (def) schema[member.getName().replace(/^(["'])(.*)\1$/, "$2")] = def
  }
  return schema
}

function findRenderFunction(sourceFile: SourceFile): RenderFunction | undefined {
  const declared = sourceFile.getFunctions().find((fn) => fn.isDefaultExport())
  if (declared) return declared

  const exported = sourceFile
    .getExportAssignment((assignment) => !assignment.isExportEquals())
    ?.getExpression()
  if (Node.isIdentifier(exported)) {
    const name = exported.getText()
    const value = sourceFile.getVariableDeclaration(name)?.getInitializer()
    return sourceFile.getFunction(name) ?? (isInlineFunction(value) ? value : undefined)
  }
  return isInlineFunction(exported) ? exported : undefined
}

function isInlineFunction(node: Node | undefined): node is ArrowFunction | FunctionExpression {
  return Node.isArrowFunction(node) || Node.isFunctionExpression(node)
}

/** Properties of an object type, following local names, `extends`, and intersections. */
function membersOf(type: Node | undefined, seen = new Set<string>()): PropertySignature[] {
  if (Node.isTypeLiteral(type)) return type.getProperties()
  if (Node.isIntersectionTypeNode(type)) {
    return type.getTypeNodes().flatMap((part) => membersOf(part, seen))
  }
  if (!Node.isTypeReference(type) && !Node.isExpressionWithTypeArguments(type)) return []

  const name = Node.isTypeReference(type)
    ? type.getTypeName().getText()
    : type.getExpression().getText()
  if (seen.has(name)) return []
  seen.add(name)

  const file = type.getSourceFile()
  const alias = file.getTypeAlias(name)
  if (alias) return membersOf(alias.getTypeNode(), seen)
  const declaration = file.getInterface(name)
  if (!declaration) return []
  return [
    ...declaration.getExtends().flatMap((parent) => membersOf(parent, seen)),
    ...declaration.getProperties(),
  ]
}

function describeMember(member: PropertySignature): ParamDef | null {
  const typeNode = member.getTypeNode()
  const paramType = typeNode && describeType(typeNode)
  if (!paramType) return null

  const def: ParamDef = { ...paramType }
  for (const doc of member.getJsDocs()) {
    const description = doc.getDescription().trim()
    if (description) def.description = description
    for (const tag of doc.getTags()) {
      const tagName = tag.getTagName()
      if (tagName !== "default" && tagName !== "example") continue
      const value = parseDefaultValue(tag.getCommentText() ?? "", def.type)
      if (value !== undefined) def[tagName] = value
    }
  }
  if (member.hasQuestionToken()) def.optional = true
  return def
}

const NON_SCALAR_REFERENCE =
  /^(?:Array|ReadonlyArray|Record|Map|Set|Date|URL|Partial|Pick|Omit|Promise)$/

/** Null for lists and objects, which the Variables panel cannot edit. */
function describeType(node: TypeNode, depth = 0): ParamType | null {
  if (Node.isParenthesizedTypeNode(node)) return describeType(node.getTypeNode(), depth)

  if (Node.isUnionTypeNode(node)) {
    const branches = node.getTypeNodes().filter((branch) => !isNullish(branch))
    const types = branches.map((branch) => describeType(branch, depth))
    if (types.length === 0 || types.some((type) => type === null)) return null
    const described = types as ParamType[]
    if (described.some((type) => type.type !== described[0].type)) return { type: "string" }
    // Every branch is a literal, so the values are known: `"card" | "plain"`
    const options = described.every((type) => type.options)
      ? described.flatMap((type) => type.options ?? [])
      : undefined
    return options ? { type: described[0].type, options } : { type: described[0].type }
  }

  if (Node.isLiteralTypeNode(node)) {
    const literal = node.getLiteral()
    if (Node.isStringLiteral(literal) || Node.isNoSubstitutionTemplateLiteral(literal)) {
      return { type: "string", options: [literal.getLiteralText()] }
    }
    const text = literal.getText()
    if (text === "true" || text === "false") return { type: "boolean" }
    const value = Number(text)
    return Number.isNaN(value) ? { type: "string" } : { type: "number", options: [value] }
  }

  if (Node.isTypeReference(node)) {
    const name = node.getTypeName().getText()
    if (NON_SCALAR_REFERENCE.test(name)) return null
    if (node.getSourceFile().getInterface(name)) return null
    const alias = node.getSourceFile().getTypeAlias(name)?.getTypeNode()
    if (alias && depth < 10) return describeType(alias, depth + 1)
    return { type: "string" }
  }

  if (
    Node.isArrayTypeNode(node) ||
    Node.isTupleTypeNode(node) ||
    Node.isTypeLiteral(node) ||
    Node.isFunctionTypeNode(node) ||
    Node.isTypeOperatorTypeNode(node)
  ) {
    return null
  }

  const text = node.getText()
  if (text === "number" || text === "boolean") return { type: text }
  return { type: "string" }
}

function isNullish(node: TypeNode) {
  const text = node.getText()
  return text === "null" || text === "undefined"
}
