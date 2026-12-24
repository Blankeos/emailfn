import { Node, type SourceFile, SyntaxKind, ts } from "ts-morph"
import type { ParamDef, ParamsSchema } from "../../types"
import { parseLiteral } from "./literal"
import { findRenderFunction, type RenderFunction } from "./renderFunction"

/** A documented value: a `@typedef`, a `@property`, or a `@param`. */
type Field = {
  type: string
  optional?: boolean
  default?: string
  example?: string
  description?: string
  /** Named like `items[]`, so the fields below it describe one item. */
  isList?: boolean
  fields: Map<string, Field>
}

type Tag = { name: string; body: string }

/**
 * Rewrite a JavaScript template's JSDoc as TypeScript, so both languages share one way of reading
 * types. `@typedef`s become exported types, and the function's `@param` types its argument.
 *
 * The comments are read here instead of by TypeScript, which stops at the first `@example` between
 * two `@param`s or `@property`s.
 */
export function typesFromJsDoc(sourceFile: SourceFile) {
  const typedefs = new Map<string, Field>()
  for (const comment of topLevelComments(sourceFile)) readComment(comment, typedefs)

  const documented = functionComments(sourceFile).map((comment) => readComment(comment, new Map()))
  const argument = documented.findLast((doc) => doc.argument)?.argument
  const example = documented.findLast((doc) => doc.example)?.example

  const types = [...typedefs].map(([name, field]) => `export type ${name} = ${typeText(field)}`)
  if (argument) types.push(`export default function (props: ${typeText(argument)}) {}`)
  return { source: types.join("\n"), example }
}

function topLevelComments(sourceFile: SourceFile) {
  const text = sourceFile.getFullText()
  const statements = sourceFile.getStatements()
  const comments = statements.flatMap((statement) => commentsBefore(statement))
  // A typedef can also come after all the code.
  const end = statements.at(-1)?.getEnd() ?? 0
  for (const range of ts.getLeadingCommentRanges(text, end) ?? []) {
    comments.push(text.slice(range.pos, range.end))
  }
  return comments
}

function functionComments(sourceFile: SourceFile) {
  let node: Node | undefined = findRenderFunction(sourceFile)
  while (node && !Node.isSourceFile(node.getParent())) node = node.getParent()
  return node ? commentsBefore(node) : []
}

function commentsBefore(node: Node) {
  return node
    .getLeadingCommentRanges()
    .map((range) => range.getText())
    .filter((text) => text.startsWith("/**"))
}

function readComment(comment: string, typedefs: Map<string, Field>) {
  let argument: Field | undefined
  let argumentName = ""
  let example: Record<string, unknown> | undefined
  let typedef: Field | undefined
  let current: Field | undefined

  for (const tag of readTags(comment)) {
    if (tag.name === "typedef") {
      const [type, rest] = readType(tag.body)
      const name = rest.match(/^[\w$]+/)?.[0]
      current = undefined
      if (!name) continue
      typedef = { type, fields: new Map() }
      typedefs.set(name, typedef)
    } else if (tag.name === "property" || tag.name === "prop") {
      const { path, field } = readField(tag.body)
      current = field
      if (typedef) addField(typedef, path, field)
    } else if (tag.name === "param" || tag.name === "arg" || tag.name === "argument") {
      const { path, field } = readField(tag.body)
      typedef = undefined
      current = undefined
      if (!argument) {
        argumentName = path[0]
        argument = path.length === 1 ? field : { type: "object", fields: new Map() }
      }
      if (path.length > 1 && path[0] === argumentName) {
        addField(argument, path.slice(1), field)
        current = field
      }
    } else if (tag.name === "example") {
      const values = readExampleObject(tag.body)
      if (!values) {
        if (current) current.example ??= tag.body
      } else if (typedef) {
        for (const [name, field] of typedef.fields) {
          // `*/` would end the comment this is written back into.
          if (Object.hasOwn(values, name)) {
            field.example ??= JSON.stringify(values[name])?.replaceAll("*/", "*\\/")
          }
        }
      } else {
        example ??= values
      }
    } else if (tag.name === "default" || tag.name === "defaultvalue") {
      if (current) current.default ??= tag.body
    }
  }
  return { argument, example }
}

/** Tags start a line. `@example` and `@default` may also follow a description on the same line. */
function readTags(comment: string): Tag[] {
  const text = comment
    .replace(/^\/\*\*/, "")
    .replace(/\*\/$/, "")
    .split(/\r?\n/)
    .map((line) => line.replace(/^\s*\* ?/, "").trimEnd())
    .join("\n")
  const starts = [
    ...text.matchAll(/(?:^|\n)[ \t]*@(\w+)|[ \t]@(example|defaultvalue|default)(?=[ \t])/g),
  ]
  return starts.map((match, index) => ({
    name: match[1] ?? match[2],
    body: text.slice(match.index + match[0].length, starts[index + 1]?.index).trim(),
  }))
}

/** Read `{type} name description`, `{type} [name=default] description` and `{type} list[].name`. */
function readField(body: string): { path: string[]; field: Field } {
  const [type, rest] = readType(body)
  const field: Field = { type: type.replace(/=$/, ""), fields: new Map() }
  if (type.endsWith("=")) field.optional = true

  let name: string
  let description: string
  if (rest.startsWith("[")) {
    const end = closingIndex(rest) ?? rest.indexOf("]")
    const [, key, fallback] = rest.slice(1, end).match(/^([^=]*)(?:=([\s\S]*))?$/) ?? []
    name = key?.trim() ?? ""
    description = rest.slice(end + 1)
    if (fallback && isPlainValue(fallback.trim())) field.default = fallback.trim()
    else field.optional = true
  } else {
    name = rest.match(/^\S+/)?.[0] ?? ""
    description = rest.slice(name.length)
  }
  const help = description.replace(/\s+/g, " ").replace(/^ ?- /, "").trim()
  if (help) field.description = help
  return { path: name.split("."), field }
}

/** False for code such as `new Date()`, which only the template can run. */
function isPlainValue(text: string) {
  return !/^(?:null|undefined|new\s.*|[\w$.]+\(.*|.*=>.*)$/s.test(text)
}

function addField(parent: Field, path: string[], field: Field) {
  let target = parent
  for (const [index, part] of path.entries()) {
    const name = part.replace(/\[\]$/, "")
    if (!name) return
    if (index === path.length - 1) {
      target.fields.set(name, field)
      return
    }
    let next = target.fields.get(name)
    if (!next) {
      next = { type: "object", fields: new Map() }
      target.fields.set(name, next)
    }
    if (part.endsWith("[]")) next.isList = true
    target = next
  }
}

function readType(body: string): [type: string, rest: string] {
  const end = body.startsWith("{") ? closingIndex(body) : undefined
  if (end === undefined) return ["", body]
  return [body.slice(1, end).trim(), body.slice(end + 1).trim()]
}

/** Where the bracket that opens `text` closes, skipping quoted text. */
function closingIndex(text: string) {
  let depth = 0
  let quote = ""
  for (let index = 0; index < text.length; index++) {
    const char = text[index]
    if (quote) {
      if (char === "\\") index++
      else if (char === quote) quote = ""
    } else if (`"'\``.includes(char)) quote = char
    else if ("{[(".includes(char)) depth++
    else if ("}])".includes(char) && --depth === 0) return index
  }
}

/** Values from `@example { name: "Ada" }` or `@example welcome({ name: "Ada" })`. */
function readExampleObject(body: string) {
  const code = body.replace(/^```\w*\s*([\s\S]*?)\s*```$/, "$1").replace(/;$/, "")
  const value = parseLiteral(code.match(/^[\w$.]+\(([\s\S]*)\)$/)?.[1] ?? code)
  return value && typeof value === "object" && !Array.isArray(value)
    ? (value as Record<string, unknown>)
    : undefined
}

const PLAIN_OBJECT = "Record<string, unknown>"

function typeText(field: Field): string {
  const type = normalizeType(field.type)
  if (field.fields.size === 0) return type

  const members = [...field.fields].map(([name, child]) => {
    const docs = [
      child.description,
      child.default && `@default ${child.default}`,
      child.example && `@example ${child.example}`,
    ].filter(Boolean)
    const comment = docs.length > 0 ? `/** ${docs.join("\n")} */\n` : ""
    return `${comment}${JSON.stringify(name)}${child.optional ? "?" : ""}: ${typeText(child)}`
  })
  const object = `{\n${members.join("\n")}\n}`
  if (field.isList || /\[\]$|^Array\b/.test(type)) return `${object}[]`
  return type === PLAIN_OBJECT || type === "any" ? object : `${type} & ${object}`
}

/** Turn JSDoc's own spellings into TypeScript: `?string`, `Array.<T>`, `String`, `*`. */
function normalizeType(type: string) {
  const [, nullable, base] = type.match(/^([?!]?)([\s\S]*?)\??$/) ?? []
  if (!base || base === "*") return "any"
  const text = base
    .split(/("[^"]*"|'[^']*'|`[^`]*`)/)
    .map((part, index) =>
      index % 2 === 1
        ? part
        : part
            .replace(/\.</g, "<")
            .replace(/\b(?:String|Number|Boolean)\b/g, (name) => name.toLowerCase())
            .replace(/\b[Oo]bject\s*</g, "Record<")
            .replace(/\b[Oo]bject\b/g, PLAIN_OBJECT)
            .replace(/\bFunction\b/g, "(() => void)")
    )
    .join("")
  return nullable === "?" || type.endsWith("?") ? `${text} | null` : text
}

/**
 * Variables for a function without type comments: the names it takes out of its argument. Their
 * types come from default values, and are text otherwise. A name used as a list or an object is
 * left out, because text in its place would break the template.
 */
export function guessParams(sourceFile: SourceFile): ParamsSchema {
  const schema: ParamsSchema = {}
  const fn = findRenderFunction(sourceFile)
  const argument = fn?.getParameters()[0]?.getNameNode()
  if (!fn || !argument) return schema

  const add = (name: string, uses: Node[], initializer?: Node) => {
    if (Object.hasOwn(schema, name) || uses.some(isUsedAsObject)) return
    const def = initializer ? guessFromDefault(initializer) : { type: "string" as const }
    if (def) schema[name] = def
  }
  const addPattern = (pattern: Node) => {
    if (!Node.isObjectBindingPattern(pattern)) return
    for (const element of pattern.getElements()) {
      const local = element.getNameNode()
      if (element.getDotDotDotToken() || !Node.isIdentifier(local)) continue
      const name = element.getPropertyNameNode()?.getText() ?? local.getText()
      if (!/^[\w$]+$/.test(name)) continue
      add(name, usesOf(fn, local.getText()), element.getInitializer())
    }
  }

  if (!Node.isIdentifier(argument)) {
    addPattern(argument)
    return schema
  }

  const reads = new Map<string, Node[]>()
  for (const use of usesOf(fn, argument.getText())) {
    const parent = use.getParent()
    if (Node.isPropertyAccessExpression(parent) && parent.getExpression() === use) {
      reads.set(parent.getName(), [...(reads.get(parent.getName()) ?? []), parent])
    } else if (Node.isVariableDeclaration(parent) && parent.getInitializer() === use) {
      addPattern(parent.getNameNode())
    }
  }
  for (const [name, uses] of reads) add(name, uses)
  return schema
}

function usesOf(fn: RenderFunction, name: string) {
  return fn
    .getDescendantsOfKind(SyntaxKind.Identifier)
    .filter((node) => node.getText() === name && !Node.isBindingElement(node.getParent()))
}

function isUsedAsObject(node: Node) {
  const parent = node.getParent()
  if (Node.isPropertyAccessExpression(parent) && parent.getExpression() === node) {
    return !(parent.getName() in String.prototype)
  }
  return (
    Node.isSpreadElement(parent) ||
    Node.isElementAccessExpression(parent) ||
    (Node.isForOfStatement(parent) && parent.getExpression() === node) ||
    (Node.isCallExpression(parent) && parent.getExpression() === node)
  )
}

function guessFromDefault(initializer: Node): ParamDef | null {
  const value = parseLiteral(initializer.getText())
  if (typeof value === "string") return { type: "string", default: value }
  if (typeof value === "number") return { type: "number", default: value }
  if (typeof value === "boolean") return { type: "boolean", default: value }
  // Lists and objects need a type comment. Other code still runs when the value is not set.
  if (Node.isArrayLiteralExpression(initializer) || Node.isObjectLiteralExpression(initializer)) {
    return null
  }
  return { type: "string", optional: true }
}
