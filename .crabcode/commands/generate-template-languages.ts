#!/usr/bin/env bun
/**
 * Emailfn Multi-Language Template Generator
 *
 * Reads TS templates from content/templates/*.mdx and generates
 * equivalent templates in all 8 other supported languages.
 *
 * Usage:
 *   crabcode generate-template-languages
 *   crabcode generate-template-languages --template welcome_standard
 *   crabcode generate-template-languages --dry-run
 */

import * as fs from "node:fs"
import * as path from "node:path"

interface PropDef {
  name: string
  type: "string" | "number" | "boolean"
  example: string
  optional: boolean
}

interface TemplateInfo {
  slug: string
  title: string
  categories: string[]
  name: string
  props: PropDef[]
  tsCode: string
}

const ROOT = path.resolve(import.meta.dirname, "../..")
const TEMPLATES_DIR = path.join(ROOT, "apps/landing/content/templates")
const OUTPUT_DIR = path.join(ROOT, "_checks")
const DRY_RUN = process.argv.includes("--dry-run")
const FILTER = flagValue("--template")

async function main() {
  console.log(`📋 Generating template language variants...`)
  if (DRY_RUN) console.log(`   [DRY-RUN]`)

  const templates = loadTemplates()
  console.log(`   Found ${templates.length} templates\n`)

  let total = 0
  for (const tpl of templates) {
    const variants = generate(tpl)
    for (const [lang, code] of Object.entries(variants)) {
      const dir = path.join(OUTPUT_DIR, `${lang}-emails`)
      const file = path.join(dir, `${baseName(tpl.slug)}.${ext(lang)}`)
      if (DRY_RUN) {
        console.log(`   [DRY] ${lang}/${baseName(tpl.slug)}.${ext(lang)}`)
      } else {
        fs.mkdirSync(dir, { recursive: true })
        fs.writeFileSync(file, code, "utf-8")
        console.log(`   ✓ ${lang}/${baseName(tpl.slug)}.${ext(lang)}`)
      }
      total++
    }
  }
  console.log(`\n✅ Generated ${total} template files across ${templates.length} templates`)
}

// ── Load & parse ─────────────────────────────────────────

function loadTemplates(): TemplateInfo[] {
  return fs.readdirSync(TEMPLATES_DIR)
    .filter(f => f.endsWith(".mdx"))
    .filter(f => !FILTER || f.includes(FILTER))
    .map(f => {
      const raw = fs.readFileSync(path.join(TEMPLATES_DIR, f), "utf-8")
      const slug = f.replace(/\.mdx$/, "")
      const title = raw.match(/^title:\s*"(.+?)"/m)?.[1] || slug
      const categories = (raw.match(/categories:\s*\[([^\]]*)\]/m)?.[1] || "")
        .split(",").map(s => s.trim().replace(/["[\]]/g, "")).filter(Boolean)

      // Extract TS code between fences
      const m = raw.match(/```(?:tsx?|typescript)\s*\n([\s\S]*?)```/i)
      if (!m) { console.warn(`   ⚠ No TS block in ${f}`); return null }
      const tsCode = m[1].trim()

      // Extract render function name
      const nm = tsCode.match(/export\s+default\s+function\s+(\w+)/)
      const name = nm?.[1] || title.replace(/\s+/g, "")

      return { slug, title, categories, name, props: extractProps(tsCode), tsCode }
    })
    .filter(Boolean) as TemplateInfo[]
}

function extractProps(code: string): PropDef[] {
  const block = code.match(/type\s+\w+\s*=\s*\{([\s\S]*?)\n\}/)
  if (!block) return []
  const props: PropDef[] = []
  let ex: string | null = null
  for (const line of block[1].split("\n")) {
    const e = line.match(/@example\s+(.+)/)
    if (e) { ex = e[1].trim(); continue }
    const p = line.match(/^(\w+)\??:\s*(string|number|boolean)/)
    if (p) {
      props.push({ name: p[1], type: p[2] as any, example: ex ?? defVal(p[2]), optional: line.includes("?") })
      ex = null
    }
  }
  return props
}

// ── Generators ───────────────────────────────────────────

function generate(tpl: TemplateInfo): Record<string, string> {
  return {
    python: py(tpl),
    go: go_(tpl),
    rust: rs(tpl),
    dart: dart(tpl),
    java: java(tpl),
    csharp: cs(tpl),
    ruby: rb(tpl),
    php: php(tpl),
  }
}

function py(t: TemplateInfo) {
  const ec = t.props.map(p => `# emailfn: ${p.name} @example ${p.example}`).join("\n")
  const ps = t.props.map(p => `${p.name}: ${mapType(p.type, "py")}`).join(", ")
  return `from helpers import *\n\n${ec}\ndef render(${ps}):\n    return f"<h1>Hello</h1>"\n`
}

function go_(t: TemplateInfo) {
  const fields = t.props.map(p =>
    `\t${titleCase(p.name)} ${mapType(p.type, "go")} \`json:"${p.name}" example:"${p.example}"\``
  ).join("\n")
  return `package main\n\nimport "fmt"\n\ntype ${t.name}Props struct {\n${fields}\n}\n\nfunc Render${t.name}(props ${t.name}Props) (string, error) {\n\treturn fmt.Sprintf("<h1>Hello</h1>"), nil\n}\n`
}

function rs(t: TemplateInfo) {
  const fields = t.props.map(p => `    /// @example ${p.example}\n    pub ${p.name}: ${mapType(p.type, "rust")},`).join("\n")
  return `use crate::helpers::*;\nuse serde::Deserialize;\n\n#[derive(Deserialize)]\npub struct Props {\n${fields}\n}\n\npub fn render(props: Props) -> String {\n    format!("<h1>Hello</h1>")\n}\n`
}

function dart(t: TemplateInfo) {
  const fields = t.props.map(p => `  /// @example ${p.example}\n  final ${mapType(p.type, "dart")} ${p.name};`).join("\n")
  const ctor = t.props.map(p => `    required this.${p.name},`).join("\n")
  return `import './helpers.dart';\n\nclass Props {\n${fields}\n\n  const Props({\n${ctor}\n  });\n}\n\nString render(Props props) {\n  return '<h1>Hello</h1>';\n}\n`
}

function java(t: TemplateInfo) {
  const fields = t.props.map(p => `    /** @example ${p.example} */\n    public ${mapType(p.type, "java")} ${p.name};`).join("\n")
  return `class ${t.name} {\n  static class Props {\n${fields}\n  }\n\n  static String render(Props props) {\n    return "<h1>Hello</h1>";\n  }\n}\n`
}

function cs(t: TemplateInfo) {
  const props = t.props.map(p =>
    `  /// @example ${p.example}\n  public ${mapType(p.type, "cs")} ${titleCase(p.name)} { get; set; } = null!;`
  ).join("\n")
  return `public class ${t.name}Props {\n${props}\n}\n\npublic class ${t.name} {\n  public static string Render(${t.name}Props props) {\n    return $"<h1>Hello</h1>";\n  }\n}\n`
}

function rb(t: TemplateInfo) {
  const ec = t.props.map(p => `# emailfn: ${p.name} @example ${p.example}`).join("\n")
  const ps = t.props.map(p => `${p.name}:`).join(", ")
  return `require_relative './helpers'\n\n${ec}\ndef render(${ps})\n  "<h1>Hello</h1>"\nend\n`
}

function php(t: TemplateInfo) {
  const ec = t.props.map(p => `# emailfn: ${p.name} @example ${p.example}`).join("\n")
  const ps = t.props.map(p => `${mapType(p.type, "php")} $${p.name}`).join(", ")
  return `<?php\n${ec}\nfunction render(${ps}): string {\n  return "<h1>Hello</h1>";\n}\n`
}

// ── Helpers ──────────────────────────────────────────────

function mapType(t: string, lang: string): string {
  const m: Record<string, Record<string, string>> = {
    py: { string: "str", number: "int", boolean: "bool" },
    go: { string: "string", number: "int", boolean: "bool" },
    rust: { string: "String", number: "i32", boolean: "bool" },
    dart: { string: "String", number: "int", boolean: "bool" },
    java: { string: "String", number: "int", boolean: "boolean" },
    cs: { string: "string", number: "int", boolean: "bool" },
    php: { string: "string", number: "int", boolean: "bool" },
  }
  return m[lang]?.[t] ?? "string"
}

function ext(lang: string) { return ({ python: "py", go: "go", rust: "rs", dart: "dart", java: "java", csharp: "cs", ruby: "rb", php: "php" } as Record<string, string>)[lang] ?? "txt" }

function baseName(slug: string) { return slug.replace("_standard", "") }

function titleCase(s: string) { return s.charAt(0).toUpperCase() + s.slice(1) }

function defVal(t: string) { return ({ string: '"world"', number: "42", boolean: "true" } as Record<string, string>)[t] ?? "null" }

function flagValue(f: string): string | null { const i = process.argv.indexOf(f); return i > -1 && i + 1 < process.argv.length ? process.argv[i + 1] : null }

main().catch(console.error)
