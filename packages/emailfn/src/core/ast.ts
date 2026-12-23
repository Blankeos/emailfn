import { readFileSync } from "node:fs"
import { resolve } from "node:path"
// Imported as files so `bun build --compile` embeds them in the standalone binary.
import dartGrammar from "@winci/tree-sitter-dart/tree-sitter-dart.wasm" with { type: "file" }
import csharpGrammar from "tree-sitter-c-sharp/tree-sitter-c_sharp.wasm" with { type: "file" }
import goGrammar from "tree-sitter-go/tree-sitter-go.wasm" with { type: "file" }
import javaGrammar from "tree-sitter-java/tree-sitter-java.wasm" with { type: "file" }
import phpGrammar from "tree-sitter-php/tree-sitter-php.wasm" with { type: "file" }
import pythonGrammar from "tree-sitter-python/tree-sitter-python.wasm" with { type: "file" }
import rubyGrammar from "tree-sitter-ruby/tree-sitter-ruby.wasm" with { type: "file" }
import rustGrammar from "tree-sitter-rust/tree-sitter-rust.wasm" with { type: "file" }
import { Language, Parser, type Node as SyntaxNode } from "web-tree-sitter"
import parserRuntime from "web-tree-sitter/web-tree-sitter.wasm" with { type: "file" }
import type { ParamDef } from "../types"
import { parseDefaultValue } from "./params"

export type AstLanguage = "csharp" | "dart" | "go" | "java" | "php" | "python" | "ruby" | "rust"

type ParsedSource = {
  source: string
  root: SyntaxNode
}

const grammars: Record<AstLanguage, string> = {
  csharp: csharpGrammar,
  dart: dartGrammar,
  go: goGrammar,
  java: javaGrammar,
  php: phpGrammar,
  python: pythonGrammar,
  ruby: rubyGrammar,
  rust: rustGrammar,
}

function readWasm(path: string) {
  // Relative to this module when running from source, absolute inside the compiled binary.
  return readFileSync(resolve(import.meta.dir, path))
}

let initPromise: Promise<void> | null = null
const languagePromises = new Map<AstLanguage, Promise<Language>>()

async function initParserRuntime() {
  initPromise ??= Parser.init({
    wasmBinary: readWasm(parserRuntime),
  })
  await initPromise
}

async function loadLanguage(language: AstLanguage) {
  let promise = languagePromises.get(language)
  if (!promise) {
    promise = (async () => {
      await initParserRuntime()
      return Language.load(readWasm(grammars[language]))
    })()
    languagePromises.set(language, promise)
  }
  return promise
}

export async function parseSource(language: AstLanguage, filePath: string): Promise<ParsedSource> {
  const source = readFileSync(filePath, "utf8")
  const grammar = await loadLanguage(language)
  const parser = new Parser()
  parser.setLanguage(grammar)
  const tree = parser.parse(source)
  parser.delete()

  if (!tree) throw new Error(`Could not parse ${filePath} as ${language}`)
  return { source, root: tree.rootNode }
}

export function nodeText(source: string, node: SyntaxNode | null | undefined) {
  return node ? source.slice(node.startIndex, node.endIndex) : ""
}

export function descendants(node: SyntaxNode): SyntaxNode[] {
  const out: SyntaxNode[] = []
  const visit = (current: SyntaxNode) => {
    for (const child of current.namedChildren) {
      out.push(child)
      visit(child)
    }
  }
  visit(node)
  return out
}

export function findDescendant(
  node: SyntaxNode,
  predicate: (node: SyntaxNode) => boolean
): SyntaxNode | null {
  for (const child of descendants(node)) {
    if (predicate(child)) return child
  }
  return null
}

export function childrenOfType(node: SyntaxNode, type: string) {
  return node.namedChildren.filter((child: SyntaxNode) => child.type === type)
}

export function firstChildOfType(node: SyntaxNode, type: string) {
  return node.namedChildren.find((child: SyntaxNode) => child.type === type) ?? null
}

export function previousNamedSibling(node: SyntaxNode) {
  const sibling = node.previousNamedSibling
  return sibling ?? null
}

export function splitTopLevel(value: string, delimiter = ",") {
  const parts: string[] = []
  let current = ""
  let quote: string | null = null
  let escaped = false
  let depth = 0

  for (let i = 0; i < value.length; i++) {
    const char = value[i]
    if (quote) {
      current += char
      if (escaped) escaped = false
      else if (char === "\\") escaped = true
      else if (char === quote) quote = null
      continue
    }
    if (char === "'" || char === '"') {
      quote = char
      current += char
      continue
    }
    if ("([{".includes(char)) depth++
    if (")]}".includes(char)) depth--
    if (char === delimiter && depth === 0) {
      parts.push(current)
      current = ""
      continue
    }
    current += char
  }
  if (current) parts.push(current)
  return parts
}

export function extractDocTag(docs: string, tag: "default" | "example") {
  return docs
    .match(new RegExp(`@${tag}[ \\t]+(.+?)(?=[ \\t]+@(?:default|example)\\b|$)`, "m"))?.[1]
    ?.trim()
}

/** Read `@default`, `@example` and the leading help text from a doc comment onto a param. */
export function applyDocs(def: ParamDef, docs: string) {
  const example = parseDefaultValue(extractDocTag(docs, "example") ?? "", def.type)
  if (example !== undefined) def.example = example
  const fallback = parseDefaultValue(extractDocTag(docs, "default") ?? "", def.type)
  if (fallback !== undefined) def.default = fallback
  const description = docs
    .split(/(?:^|\s)@\w+/)[0]
    .replace(/<\/?summary>/g, "")
    .replace(/\s+/g, " ")
    .trim()
  if (description) def.description = description
}

export function commentsBefore(source: string, node: SyntaxNode) {
  const before = source.slice(0, node.startIndex)
  const block = before.match(/\/\*\*((?:(?!\*\/)[\s\S])*)\*\/\s*$/)
  if (block) {
    return block[1]
      .split(/\r?\n/)
      .map((line) => line.replace(/^\s*\*\s?/, "").trim())
      .join("\n")
  }

  const lines = before.split(/\r?\n/)
  const docs: string[] = []

  for (let i = lines.length - 1; i >= 0; i--) {
    const line = lines[i].trim()
    if (!line) {
      if (docs.length > 0) break
      continue
    }
    const doc = line.match(/^(?:\/\/\/|\/\/|#)\s?(.*)$/)
    if (!doc) break
    docs.unshift(doc[1])
  }

  return docs.join("\n")
}
