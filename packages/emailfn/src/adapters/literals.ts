/**
 * Normalize boolean literal spelling without touching text inside string literals.
 * Python's `True`/`False` and C#'s `True`/`False` doc examples map to JS booleans;
 * PHP literals are case-insensitive.
 */
export function normalizeBoolLiterals(value: string, caseInsensitive = false) {
  let out = ""
  let outside = ""
  const flush = () => {
    out += caseInsensitive
      ? outside.replace(/\btrue\b/gi, "true").replace(/\bfalse\b/gi, "false")
      : outside.replace(/\bTrue\b/g, "true").replace(/\bFalse\b/g, "false")
    outside = ""
  }

  let quote: string | null = null
  let escaped = false
  for (const char of value) {
    if (quote) {
      out += char
      if (escaped) escaped = false
      else if (char === "\\") escaped = true
      else if (char === quote) quote = null
    } else if (char === "'" || char === '"') {
      flush()
      quote = char
      out += char
    } else {
      outside += char
    }
  }
  flush()
  return out
}
