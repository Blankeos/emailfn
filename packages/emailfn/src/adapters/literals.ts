import type { ParamDef } from "../types"

export type LiteralLanguage = "blood" | "csharp" | "dart" | "java" | "php" | "python" | "ruby"

export type CodeLiteral =
  | { kind: "value"; value: string | number | boolean }
  | { kind: "null" }
  /** Anything that needs the language to evaluate: constants, calls, interpolation, concatenation. */
  | { kind: "expression" }

const EXPRESSION: CodeLiteral = { kind: "expression" }
const NUMBER = /^[-+]?(?:0[xX][\da-fA-F_]+|(?:\d[\d_]*)?\.?\d[\d_]*(?:[eE][-+]?\d+)?)$/
const NUMBER_SUFFIX: Partial<Record<LiteralLanguage, RegExp>> = {
  blood: /(?:[ui](?:8|16|32|64)|f(?:32|64))$/,
  csharp: /(?:[fFdDmM]|[uU]?[lL]|[lL]?[uU])$/,
  java: /[fFdDlL]$/,
}

/**
 * Read a default value from source code. Only plain literals become values; everything else is
 * reported as an expression so the caller leaves it to the language instead of guessing.
 */
export function parseCodeLiteral(raw: string, language: LiteralLanguage): CodeLiteral {
  const text = raw.trim()
  if (/^(?:null|nil|None|NULL|Null)$/.test(text)) return { kind: "null" }

  const boolText = language === "python" || language === "php" ? text.toLowerCase() : text
  if (boolText === "true") return { kind: "value", value: true }
  if (boolText === "false") return { kind: "value", value: false }

  const isHex = /^[-+]?0[xX]/.test(text)
  const digits = isHex ? text : text.replace(NUMBER_SUFFIX[language] ?? /$^/, "")
  if (NUMBER.test(digits)) {
    const negative = digits.startsWith("-")
    const value = Number(digits.replace(/^[-+]/, "").replaceAll("_", ""))
    if (Number.isFinite(value)) return { kind: "value", value: negative ? -value : value }
  }

  return parseString(text, language)
}

function parseString(text: string, language: LiteralLanguage): CodeLiteral {
  const match = text.match(/^([a-zA-Z@$]{0,2})("""|'''|"|')/)
  if (!match) return EXPRESSION
  const [opening, prefix, quote] = match
  const isTriple = quote.length === 3
  // Single quotes hold one character there, which is a number.
  if (language === "blood" && quote === "'") return EXPRESSION
  if (isTriple && language !== "python" && language !== "dart") return EXPRESSION

  const lowerPrefix = prefix.toLowerCase()
  const allowedPrefixes: Partial<Record<LiteralLanguage, string[]>> = {
    python: ["", "r", "u"],
    dart: ["", "r"],
    csharp: ["", "@"],
  }
  if (!(allowedPrefixes[language] ?? [""]).includes(lowerPrefix)) return EXPRESSION
  const isRaw = lowerPrefix === "r"
  const isVerbatim = lowerPrefix === "@"

  let body = ""
  let i = opening.length
  while (i < text.length && !text.startsWith(quote, i)) {
    if (text[i] === "\\" && !isVerbatim) {
      body += text.slice(i, i + 2)
      i += 2
    } else {
      body += text[i++]
      // C# verbatim strings escape a quote by doubling it.
      if (isVerbatim && text.startsWith('""', i)) {
        body += '"'
        i += 2
      }
    }
  }
  // The literal has to span the whole expression: `"a" + b` is not a literal.
  if (!text.startsWith(quote, i) || i + quote.length !== text.length) return EXPRESSION
  if (isRaw || isVerbatim) return { kind: "value", value: body }

  if (quote === "'" && (language === "php" || language === "ruby")) {
    return { kind: "value", value: body.replace(/\\([\\'])/g, "$1") }
  }

  const withoutEscapes = body.replace(/\\[\s\S]/g, "")
  if (language === "ruby" && /#[{@$]/.test(withoutEscapes)) return EXPRESSION
  if (language === "php" && /\$[a-zA-Z_{]|\{\$/.test(withoutEscapes)) return EXPRESSION
  if (language === "dart" && /\$[a-zA-Z_{]/.test(withoutEscapes)) return EXPRESSION
  if (language === "blood") {
    // `$$` is a literal dollar sign there.
    if (/\$[a-zA-Z_{]/.test(withoutEscapes.replaceAll("$$", ""))) return EXPRESSION
    body = body.replace(/\$\$/g, () => "$")
  }

  return { kind: "value", value: decodeEscapes(body, language === "python" || language === "php") }
}

const SIMPLE_ESCAPES: Record<string, string> = {
  n: "\n",
  t: "\t",
  r: "\r",
  b: "\b",
  f: "\f",
  "0": "\0",
}

function decodeEscapes(body: string, keepUnknown: boolean) {
  return body.replace(
    /\\(?:u\{([\da-fA-F]+)\}|u([\da-fA-F]{4})|x([\da-fA-F]{2})|([\s\S]))/g,
    (whole, braced, unicode, hex, char) => {
      const code = braced ?? unicode ?? hex
      if (code !== undefined) return String.fromCodePoint(Number.parseInt(code, 16))
      if (char in SIMPLE_ESCAPES) return SIMPLE_ESCAPES[char]
      return /[\\'"$#]/.test(char) || !keepUnknown ? char : whole
    }
  )
}

/** Record a default found in source code on a param definition. */
export function applyCodeDefault(def: ParamDef, raw: string, language: LiteralLanguage) {
  const literal = parseCodeLiteral(raw, language)
  if (literal.kind === "value" && typeof literal.value === def.type) def.default = literal.value
  // The language still has a fallback, so leaving the param out is fine.
  else def.optional = true
}

/** Infer a param type from an untyped default or example, e.g. Ruby's `count: 3`. */
export function inferLiteralType(raw: string, language: LiteralLanguage): ParamDef["type"] {
  const literal = parseCodeLiteral(raw, language)
  if (literal.kind !== "value") return "string"
  return typeof literal.value as ParamDef["type"]
}
