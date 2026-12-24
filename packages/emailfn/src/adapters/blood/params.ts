import { readFileSync } from "node:fs"
import { applyDocs } from "../../core/ast"
import type { ListItemDef, ParamDef, ParamsSchema, ScalarType } from "../../types"
import { applyCodeDefault } from "../literals"
import { parseListLiteral } from "../ts/literal"

/** A struct field, as written. */
export type BloodField = { name: string; type: string; default?: string; docs: string }

export type BloodFunction = {
  /** The type of its one argument, or null when it takes none. */
  argument: string | null
  /** `move ` or `mut `, which Blood wants repeated by the caller. */
  mode: string
  /** Error types from `fails { … }`. */
  fails: string[]
}

export type BloodTemplate = {
  namespace: string
  functions: Partial<Record<"render" | "subject" | "text", BloodFunction>>
  structs: Map<string, BloodField[]>
}

export function extractBloodParams(filePath: string): ParamsSchema {
  const template = readBloodTemplate(readFileSync(filePath, "utf8"))
  const fields = template.structs.get(template.functions.render?.argument ?? "") ?? []
  return schemaOf(fields, template.structs)
}

/** Read the parts of a template emailfn needs. There is no parser to install, so it stays small. */
export function readBloodTemplate(source: string): BloodTemplate {
  const code = blankText(source)
  const functions: BloodTemplate["functions"] = {}
  let namespace = ""

  for (const match of code.matchAll(/^[ \t]*(?:pub\s+)?fn\s+(render|subject|text)\s*\(/gm)) {
    const name = match[1] as "render" | "subject" | "text"
    const open = match.index + match[0].length - 1
    const close = closingIndex(code, open)
    const parameters = split(code.slice(open + 1, close))
    if (parameters.length > 1) continue
    const [, mode = "", argument = null] =
      parameters[0]?.match(/^(move\s+|mut\s+)?\w+\s*:\s*([\s\S]+)$/) ?? []
    const signature = code.slice(close + 1).split(/\bfn\b/)[0]
    // `subject` and `text` could be helpers of the template's own.
    if (name !== "render" && !/^\s*->\s*str\b/.test(signature)) continue
    const fails = signature.match(
      /^[^{]*(?:\bneeds\s*\{[^}]*\}\s*)?\bfails\s*(?:\{([^}]*)\}|([\w.]+))/
    )
    functions[name] = {
      argument: argument?.trim() ?? null,
      mode: mode ? `${mode.trim()} ` : "",
      fails: split(fails?.[1] ?? fails?.[2] ?? ""),
    }
    if (name === "render") {
      const before = code.slice(0, match.index)
      namespace = [...before.matchAll(/^[ \t]*namespace\s+([\w.]+)/gm)].at(-1)?.[1] ?? ""
    }
  }

  const structs = new Map<string, BloodField[]>()
  for (const match of code.matchAll(/\bstruct\s+(\w+)\s*\{/g)) {
    const open = match.index + match[0].length - 1
    structs.set(match[1], readFields(source, code, open + 1, closingIndex(code, open)))
  }

  for (const name of ["subject", "text"] as const) {
    const argument = functions[name]?.argument
    if (argument && argument !== functions.render?.argument) delete functions[name]
  }
  return { namespace, functions, structs }
}

function readFields(source: string, code: string, from: number, to: number) {
  const fields: BloodField[] = []
  const start = /(?:@\w+(?:\([^)]*\))?\s*)*(?:(?:pub|priv)\s+)?((?:r#)?\w+)\s*:\s*/y
  let at = from
  while (at < to) {
    start.lastIndex = at
    const match = start.exec(code)
    if (!match) {
      at++
      continue
    }
    const typeStart = start.lastIndex
    const typeEnd = scanTo(code, typeStart, to, "=,\n", true)
    let end = typeEnd
    let fallback: string | undefined
    if (code[typeEnd] === "=") {
      end = scanTo(code, typeEnd + 1, to, ",\n", false)
      // Text is blank in `code`, so the value comes from the source.
      fallback = source.slice(typeEnd + 1, end).trim()
    }
    fields.push({
      name: match[1],
      type: code.slice(typeStart, typeEnd).trim(),
      default: fallback,
      docs: docsBefore(source, at),
    })
    at = end + 1
  }
  return fields
}

function docsBefore(source: string, index: number) {
  const lines = source.slice(0, index).split(/\r?\n/)
  const docs: string[] = []
  if (lines.pop()?.trim()) return ""
  while (lines.length > 0) {
    const comment = lines.pop()?.match(/^\s*\/\/\/?\s?(.*)$/)
    if (!comment) break
    docs.unshift(comment[1])
  }
  return docs.join("\n")
}

function schemaOf(fields: BloodField[], structs: BloodTemplate["structs"], isItem = false) {
  const schema: ParamsSchema = {}
  for (const field of fields) {
    const { inner, optional } = unwrapOption(field.type)
    const element = isItem ? undefined : listElement(inner)
    const item = element && describeItem(element, structs)
    const type = item ? "list" : scalarType(inner)
    if (!type) continue

    const def: ParamDef = item ? { type, item } : { type }
    applyDocs(def, field.docs)
    if (item) {
      const example = parseListLiteral(field.docs.match(/@example\s+(\[[\s\S]*\])/)?.[1] ?? "")
      if (example) def.example = example
    }
    if (field.default !== undefined) {
      const list = item && parseListLiteral(field.default)
      if (list) def.default = list
      else if (item) def.optional = true
      else applyCodeDefault(def, field.default, "blood")
    } else if (optional && def.default === undefined) {
      def.optional = true
    }
    schema[plainName(field.name)] = def
  }
  return schema
}

function describeItem(type: string, structs: BloodTemplate["structs"]): ListItemDef | null {
  const scalar = scalarType(type)
  if (scalar) return { type: scalar }
  const fields = structs.get(type)
  return fields ? { type: "object", fields: schemaOf(fields, structs, true) } : null
}

/** `r#type` is how a field gets a keyword for a name. */
export function plainName(name: string) {
  return name.replace(/^r#/, "")
}

export function scalarType(type: string): ScalarType | null {
  if (type === "str") return "string"
  if (type === "bool") return "boolean"
  return /^(?:[ui](?:8|16|32|64)|f32|f64)$/.test(type) ? "number" : null
}

export function unwrapOption(type: string) {
  const inner = type.match(/^(?:std\.)?Option\s*<([\s\S]*)>$/)?.[1].trim()
  return { inner: inner ?? type, optional: inner !== undefined }
}

export function listElement(type: string) {
  return type.match(/^(?:std\.)?Vec\s*<([\s\S]*)>$/)?.[1].trim()
}

/** Blank out comments and text, keeping every position, so brackets inside them don't count. */
export function blankText(source: string) {
  const out = source.split("")
  const blank = (from: number, to: number) => {
    for (let index = from; index < to; index++) if (out[index] !== "\n") out[index] = " "
  }
  const skipString = (from: number): number => {
    let index = from + 1
    while (index < source.length && source[index] !== '"') {
      if (source[index] === "\\") index += 2
      else if (source.startsWith("${", index)) index = skipCode(index + 2)
      else index++
    }
    return index + 1
  }
  /** Skip to the end of `${ … }`, which can hold more strings. */
  const skipCode = (from: number): number => {
    let depth = 1
    let index = from
    while (index < source.length && depth > 0) {
      if (source[index] === '"') {
        index = skipString(index)
        continue
      }
      if (source[index] === "{") depth++
      if (source[index] === "}") depth--
      index++
    }
    return index
  }

  let index = 0
  while (index < source.length) {
    let end = index
    const raw = source.slice(index).match(/^\br(#+)"/)
    if (raw && !/\w/.test(source[index - 1] ?? "")) {
      const close = source.indexOf(`"${raw[1]}`, index + raw[0].length)
      end = close < 0 ? source.length : close + 1 + raw[1].length
    } else if (source.startsWith("//", index)) {
      const newline = source.indexOf("\n", index)
      end = newline < 0 ? source.length : newline
    } else if (source[index] === '"') {
      end = skipString(index)
    } else if (source[index] === "'") {
      end = index + (source.slice(index).match(/^'(?:\\[^']*|[^\\'])'/)?.[0].length ?? 1)
    }
    blank(index, end)
    index = Math.max(end, index + 1)
  }
  return out.join("")
}

function closingIndex(code: string, open: number) {
  let depth = 0
  for (let index = open; index < code.length; index++) {
    if ("({[".includes(code[index])) depth++
    else if (")}]".includes(code[index]) && --depth === 0) return index
  }
  return code.length
}

/** The first of `stops` outside brackets. Types also use `<` and `>` as brackets. */
function scanTo(code: string, from: number, to: number, stops: string, isType: boolean) {
  let depth = 0
  for (let index = from; index < to; index++) {
    const char = code[index]
    if (depth === 0 && stops.includes(char)) return index
    if ("({[".includes(char) || (isType && char === "<")) depth++
    else if (")}]".includes(char) || (isType && char === ">")) depth--
  }
  return to
}

function split(list: string) {
  const parts: string[] = []
  for (let at = 0; at < list.length; ) {
    const end = scanTo(list, at, list.length, ",", true)
    const part = list.slice(at, end).trim()
    if (part) parts.push(part)
    at = end + 1
  }
  return parts
}
