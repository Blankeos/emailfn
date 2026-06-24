import { readFileSync } from "node:fs"
import { basename, extname } from "node:path"
import { parseDefaultValue, unquote } from "../core/params"
import type { ParamDef, ParamsSchema } from "../types"

type ParamType = ParamDef["type"]

export function extractDartParams(filePath: string): ParamsSchema {
  const source = readFileSync(filePath, "utf8")
  const propsBody = matchBlock(source, /class\s+Props\b[^{]*\{/)
  if (!propsBody) return {}

  const schema: ParamsSchema = {}

  for (const match of propsBody.matchAll(/\b(?:final\s+)?([A-Za-z_][\w<>?]*)\s+(\w+)\s*;/g)) {
    const [, rawType, name] = match
    schema[name] = { type: mapDartType(rawType) }
  }

  const constructorMatch = source.match(/(?:const\s+)?Props\s*\((\{[\s\S]*?\})\s*\)\s*;/)
  const constructorBody = constructorMatch?.[1] ?? ""

  for (const match of constructorBody.matchAll(/this\.(\w+)\s*=\s*([^,}\n]+)/g)) {
    const [, name, rawDefault] = match
    const def = schema[name]
    if (!def) continue
    const value = parseDefaultValue(rawDefault, def.type)
    if (value !== undefined) def.default = value
  }

  return schema
}

export function extractRustParams(filePath: string): ParamsSchema {
  const source = readFileSync(filePath, "utf8")
  const structBody = matchBlock(source, /(?:pub\s+)?struct\s+Props\b[^{]*\{/)
  if (!structBody) return {}

  const schema: ParamsSchema = {}
  const lines = structBody.split(/\r?\n/)
  let pendingDocs: string[] = []

  for (const line of lines) {
    const doc = line.match(/^\s*\/\/\/\s?(.*)$/)
    if (doc) {
      pendingDocs.push(doc[1])
      continue
    }

    const field = line.match(/^\s*(?:pub\s+)?(\w+)\s*:\s*([^,]+),?/)
    if (!field) {
      if (line.trim()) pendingDocs = []
      continue
    }

    const [, name, rawType] = field
    const type = mapRustType(rawType)
    const def: ParamDef = { type }
    const defaultRaw = extractDocDefault(pendingDocs.join("\n"))
    if (defaultRaw !== undefined) {
      const value = parseDefaultValue(defaultRaw, type)
      if (value !== undefined) def.default = value
    }
    schema[name] = def
    pendingDocs = []
  }

  return schema
}

export function extractGoParams(filePath: string): ParamsSchema {
  const source = readFileSync(filePath, "utf8")
  const template = basename(filePath, extname(filePath))
  const renderName = `Render${pascalCase(template)}`
  const fnRegex = new RegExp(`func\\s+${renderName}\\s*\\(\\s*\\w+\\s+([A-Za-z_][\\w]*)`)
  const propsType = source.match(fnRegex)?.[1] ?? "Props"
  const structBody = matchBlock(source, new RegExp(`type\\s+${escapeRegExp(propsType)}\\s+struct\\s*\\{`))
  if (!structBody) return {}

  const schema: ParamsSchema = {}
  const lines = structBody.split(/\r?\n/)
  let pendingDocs: string[] = []

  for (const line of lines) {
    const doc = line.match(/^\s*\/\/\s?(.*)$/)
    if (doc) {
      pendingDocs.push(doc[1])
      continue
    }

    const field = line.match(/^\s*([A-Z]\w*)\s+([^`\s]+)(?:\s+`([^`]*)`)?/)
    if (!field) {
      if (line.trim()) pendingDocs = []
      continue
    }

    const [, fieldName, rawType, tag = ""] = field
    const name = extractGoTag(tag, "json")?.split(",")[0] || lowerFirst(fieldName)
    if (name === "-") continue

    const type = mapGoType(rawType)
    const def: ParamDef = { type }
    const defaultRaw = extractGoTag(tag, "default") ?? extractDocDefault(pendingDocs.join("\n"))
    if (defaultRaw !== undefined) {
      const value = parseDefaultValue(defaultRaw, type)
      if (value !== undefined) def.default = value
    }
    schema[name] = def
    pendingDocs = []
  }

  return schema
}

export function extractPythonParams(filePath: string): ParamsSchema {
  const source = readFileSync(filePath, "utf8")
  const header = source.match(/def\s+render\s*\(([^)]*)\)\s*:/)?.[1]
  if (!header || /^\s*props\s*(?::[^=]+)?\s*$/.test(header.trim())) return {}

  const schema: ParamsSchema = {}
  for (const param of splitTopLevel(header, ",")) {
    const part = param.trim()
    if (!part || part === "*" || part.startsWith("**") || part.startsWith("*")) continue
    const match = part.match(/^(\w+)\s*(?::\s*([^=]+?))?\s*(?:=\s*(.+))?$/)
    if (!match) continue
    const [, name, rawType = "str", rawDefault] = match
    if (name === "self") continue
    const type = mapPythonType(rawType)
    const def: ParamDef = { type }
    if (rawDefault !== undefined) {
      const value = parseDefaultValue(rawDefault.replace(/\bTrue\b/g, "true").replace(/\bFalse\b/g, "false"), type)
      if (value !== undefined) def.default = value
    }
    schema[name] = def
  }
  return schema
}

export function extractRubyParams(filePath: string): ParamsSchema {
  const source = readFileSync(filePath, "utf8")
  const header = source.match(/def\s+render\s*(?:\(([^)]*)\)|([^\n]*))/)?.[1]
    ?? source.match(/def\s+render\s+([^\n]*)/)?.[1]
  if (!header || /^\s*props\s*$/.test(header.trim())) return {}

  const schema: ParamsSchema = {}
  for (const param of splitTopLevel(header, ",")) {
    const part = param.trim()
    if (!part || part.startsWith("**") || part.startsWith("*")) continue
    const match = part.match(/^(\w+):\s*(.+)$/)
    if (!match) continue
    const [, name, rawDefault] = match
    const type = inferLiteralType(rawDefault)
    const def: ParamDef = { type }
    const value = parseDefaultValue(rawDefault, type)
    if (value !== undefined) def.default = value
    schema[name] = def
  }
  return schema
}

function matchBlock(source: string, openRegex: RegExp): string | null {
  const match = openRegex.exec(source)
  if (!match) return null
  const start = match.index + match[0].length
  let depth = 1
  for (let i = start; i < source.length; i++) {
    const char = source[i]
    if (char === "{") depth++
    if (char === "}") depth--
    if (depth === 0) return source.slice(start, i)
  }
  return null
}

function splitTopLevel(value: string, delimiter: string) {
  const parts: string[] = []
  let current = ""
  let quote: string | null = null
  let depth = 0

  for (let i = 0; i < value.length; i++) {
    const char = value[i]
    const prev = value[i - 1]
    if ((char === "'" || char === '"') && prev !== "\\") quote = quote === char ? null : quote ?? char
    if (!quote) {
      if ("([{".includes(char)) depth++
      if (")] }".replace(" ", "").includes(char)) depth--
      if (char === delimiter && depth === 0) {
        parts.push(current)
        current = ""
        continue
      }
    }
    current += char
  }
  if (current) parts.push(current)
  return parts
}

function mapDartType(raw: string): ParamType {
  const type = raw.replace(/[?<>]/g, "").trim()
  if (["int", "double", "num"].includes(type)) return "number"
  if (type === "bool") return "boolean"
  return "string"
}

function mapRustType(raw: string): ParamType {
  const type = raw.trim().replace(/^Option\s*<|>$/g, "")
  if (["bool"].includes(type)) return "boolean"
  if (/^(u|i)(8|16|32|64|128|size)$/.test(type) || ["f32", "f64"].includes(type)) return "number"
  return "string"
}

function mapGoType(raw: string): ParamType {
  const type = raw.trim()
  if (type === "bool") return "boolean"
  if (/^(u?int(8|16|32|64)?|float32|float64)$/.test(type)) return "number"
  return "string"
}

function mapPythonType(raw: string): ParamType {
  const type = raw.trim().replace(/["']/g, "")
  if (["bool", "boolean"].includes(type)) return "boolean"
  if (["int", "float", "number"].includes(type)) return "number"
  return "string"
}

function inferLiteralType(raw: string): ParamType {
  const value = raw.trim()
  if (value === "true" || value === "false") return "boolean"
  if (!Number.isNaN(Number(value))) return "number"
  return "string"
}

function extractDocDefault(docs: string) {
  return docs.match(/@default\s+([^\n]+)/)?.[1]?.trim()
}

function extractGoTag(tag: string, key: string) {
  return tag.match(new RegExp(`${key}:"([^"]*)"`))?.[1]
}

function pascalCase(name: string) {
  return name
    .replace(/[^a-zA-Z0-9]+/g, " ")
    .trim()
    .split(/\s+/)
    .filter(Boolean)
    .map((part) => part.charAt(0).toUpperCase() + part.slice(1))
    .join("")
}

function lowerFirst(value: string) {
  return value.charAt(0).toLowerCase() + value.slice(1)
}

function escapeRegExp(value: string) {
  return value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")
}
