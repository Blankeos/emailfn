import { existsSync, mkdirSync, readFileSync, rmSync, writeFileSync } from "node:fs"
import { homedir } from "node:os"
import { basename, dirname, join, relative } from "node:path"
import { createGeneratedHarnessAdapter } from "../generated"
import { asciiJson, harnessDir } from "../harness"
import { collectSources, type SourceFile } from "../sources"
import {
  type BloodField,
  type BloodTemplate,
  blankText,
  extractBloodParams,
  listElement,
  plainName,
  readBloodTemplate,
  scalarType,
  unwrapOption,
} from "./params"

export const bloodAdapter = createGeneratedHarnessAdapter({
  language: "blood",
  extensions: [".blood"],
  extractParams: extractBloodParams,
  serializeRenders: true,

  buildHarness(dir, emailPath, params) {
    const template = readBloodTemplate(readFileSync(emailPath, "utf8"))
    // One package for every template in the folder, so they share Blood's cache.
    const runDir = harnessDir(dir, "blood")
    const src = join(runDir, "src")
    rmSync(src, { recursive: true, force: true })
    for (const file of collectSources(dir, emailPath, {
      extension: ".blood",
      declares,
      mentions,
    })) {
      const target = join(src, relative(dir, file.path))
      mkdirSync(dirname(target), { recursive: true })
      writeFileSync(target, file.source)
    }
    const main = [template.namespace, "main"].filter(Boolean).join(".")
    writeFileSync(
      join(runDir, "package.blood"),
      `Package { name: "emailfn_run", entry: "${main}" }\n`
    )
    writeFileSync(join(src, "emailfn_main.blood"), mainSource(template, basename(emailPath)))

    return {
      command: [bloodCommand(), "run", "--dev", "--no-color"],
      cwd: runDir,
      stdin: asciiJson(params),
      timeoutMs: 120_000,
      formatError: formatBloodError,
    }
  },
})

/** Blood's installer leaves PATH alone, so look where it installs too. */
export function bloodCommand() {
  const installed = join(homedir(), ".blood", "bin", "blood")
  return Bun.which("blood") ?? (existsSync(installed) ? installed : "blood")
}

/** Blood picks these files up by name; templates never use them. */
const NOT_HELPERS = /^(?:package|workspace|tests|.*_tests|.*_spec)\.blood$/

/** Each stretch of a file, with the namespace it belongs to. */
function sections(source: string) {
  const parts = blankText(source).split(/^[ \t]*namespace\s+([\w.]+)/m)
  const found = [{ prefix: "", code: parts[0] }]
  for (let index = 1; index < parts.length; index += 2) {
    found.push({ prefix: `${parts[index]}.`, code: parts[index + 1] })
  }
  return found
}

/** Full names of a file's items, e.g. `emails.brand.footer`. */
function declares({ path, source }: SourceFile) {
  if (NOT_HELPERS.test(basename(path))) return []
  return sections(source).flatMap(({ prefix, code }) =>
    [
      ...code.matchAll(
        /^[ \t]*(?:@\w+(?:\([^)]*\))?\s*)*(?:(?:pub|priv|linear)\s+)*(?:fn|struct|enum|const|type|trait|service|layer)\s+([\w.]+)/gm
      ),
    ].map((match) => prefix + match[1])
  )
}

/** True when a source uses one of `names`, by its full name or from the same namespace. */
function mentions(source: string, names: string[]) {
  const wanted = new Set(names)
  // `Line` brings in the file with `fn Line.total`, which is called as `line.total()`.
  for (const name of names) {
    const owner = name.replace(/\.\w+$/, "")
    if (/(?:^|\.)[A-Z]\w*$/.test(owner)) wanted.add(owner)
  }
  // Text is kept, because `"${emails.brand.footer()}"` uses the footer.
  const code = source.replace(/^\s*\/\/.*$/gm, "")
  const prefixes = new Set(["", ...sections(source).map((section) => section.prefix)])
  for (const [path] of code.matchAll(/[A-Za-z_]\w*(?:\.[A-Za-z_]\w*)*/g)) {
    const parts = path.split(".")
    for (let length = 1; length <= parts.length; length++) {
      const name = parts.slice(0, length).join(".")
      for (const prefix of prefixes) if (wanted.has(prefix + name)) return true
    }
  }
  return false
}

/**
 * The program that reads the variables, builds the template's struct, and prints the result. It
 * lives in the template's namespace, so defaults like `HOME` mean the same thing in both.
 */
function mainSource(template: BloodTemplate, file: string) {
  const { render, subject, text } = template.functions
  if (!render) throw new Error(`${file} must define "pub fn render" with at most one argument.`)

  const inputs: string[] = []
  const props = render.argument && buildStruct(template, render.argument, "input", inputs, file)
  const outputs = Object.entries({ html: render, subject, text }).flatMap(([key, fn]) =>
    fn ? [{ key, fn, name: key === "html" ? "render" : key }] : []
  )
  // A fresh value for each call, because a function may take it with `move` or change it.
  const calls = outputs.map(({ key, fn, name }) => {
    const plain = `${name}(${fn.argument ? `${fn.mode}${key}_props` : ""})${fn.fails.length > 0 ? "?" : ""}`
    const call = explained(plain, fn.fails, template)
    const setup = fn.argument ? `        let ${key}_props = ${props}\n` : ""
    return `${setup}        let ${key} = ${call}`
  })
  const fails = new Set(["std.sys.IoError", "std.Malformed", "std.json.Bad"])
  for (const { fn } of outputs) for (const name of fn.fails) fails.add(name)

  return `${template.namespace ? `namespace ${template.namespace}\n` : ""}
${[...new Set(inputs)].join("\n")}
@derive(std.Json) struct EmailfnOutput { ${outputs.map(({ key }) => `${key}: str`).join(", ")} }

fn main() fails { ${[...fails].join(", ")} } {
    provide { std.sys.Host } {
        let bytes = std.bytes.Bytes.new()
        while std.sys.Stdio.read_in(mut bytes)? > 0 {}
${props ? `        let json = bytes.to_str()?\n        let input = ${DECODE}\n` : ""}${calls.join("\n")}
        let output = std.json.encode(EmailfnOutput { ${outputs.map(({ key }) => `${key}: ${key}`).join(", ")} })
        std.sys.Stdio.write_out("\\n\${output}\\n")?
    }
}
`
}

/** Blood says only the name of an error that ends a program, so the program prints the rest first. */
const DECODE = `try { std.json.decode<EmailfnInput>(json)? } catch { e => {
            std.sys.Stdio.eprintln("emailfn failure: \${e}")
            fail e
        } }`

/** `call`, printing what is inside its error when the template declares it with plain fields. */
function explained(call: string, fails: string[], template: BloodTemplate) {
  const arms = fails.map((name) => {
    const fields = template.structs.get(name)
    if (!fields?.length || !fields.every((field) => scalarType(field.type))) return null
    const names = fields.map((field) => field.name)
    const shown = names.map((field) => `${plainName(field)}: \${${field}}`).join(", ")
    return `${name} { ${names.join(", ")} } => {
            std.sys.Stdio.eprintln("emailfn failure: ${name} { ${shown} }")
            fail ${name} { ${names.map((field) => `${field}: ${field}`).join(", ")} }
        }`
  })
  if (arms.length === 0 || arms.includes(null)) return call
  return `try { ${call} } catch { ${arms.join("\n        ")} }`
}

/**
 * Code that builds `type` from decoded JSON. It decodes into structs of its own, so templates need
 * no `@derive(std.Json)`, and a missing value falls back to the default written in the template.
 */
function buildStruct(
  template: BloodTemplate,
  type: string,
  input: string,
  inputs: string[],
  file: string,
  isItem = false
): string {
  const fields = template.structs.get(type)
  if (!fields) throw new Error(`${file} must define "struct ${type}", the argument of render.`)

  const decoded: string[] = []
  const values: string[] = []
  for (const field of fields) {
    const value = buildField(field, isItem)
    if (value !== null) values.push(`${field.name}: ${value}`)
  }
  inputs.push(
    `@derive(std.Json) struct ${isItem ? `EmailfnItem${type}` : "EmailfnInput"} { ${decoded.join(", ")} }`
  )
  return `${type} { ${values.join(", ")} }`

  function buildField(field: BloodField, inItem: boolean): string | null {
    const { inner, optional } = unwrapOption(field.type)
    const element = listElement(inner)
    const from = `${input}.${field.name}`
    const canBeMissing = optional || field.default !== undefined
    const decode = (json: string) =>
      decoded.push(`${field.name}: ${canBeMissing ? `Option<${json}>` : json}`)

    if (scalarType(inner) || (!inItem && element && scalarType(element))) {
      decode(inner)
      if (field.default === undefined) return `${from}.clone()`
      if (!optional) return `${from}.clone() ?? (${field.default})`
      return `if ${from}.is_some() { ${from}.clone() } else { ${field.default} }`
    }
    if (!inItem && element && template.structs.has(element)) {
      decode(`Vec<EmailfnItem${element}>`)
      const list = (source: string) =>
        `${source}.map { item => ${buildStruct(template, element, "item", inputs, file, true)} }`
      if (!canBeMissing) return list(from)
      const some = optional ? `.Some(${list("items")})` : list("items")
      return `match ${from} { .Some(items) => ${some}, .None => ${field.default ?? ".None"} }`
    }
    // Not something the Variables panel can edit.
    if (field.default !== undefined) return null
    if (optional) return ".None"
    if (element) return "[]"
    throw new Error(
      `Give "${field.name}" in ${type} a default. emailfn can't fill in a ${field.type} for you.`
    )
  }
}

function formatBloodError(output: string) {
  const variable = output.match(
    /emailfn failure: Bad \{ at: \d+, field: Option\.Some \{ value: (.+?) \}, expected: (.+?), found: Token\.(\w+)/
  )
  if (variable) return `"${variable[1]}" must be ${variable[2]}, but it got ${variable[3]}.`

  return output
    .replace(/\nbacktrace:\n[\s\S]*$/, "")
    .replace(/^error: \d+ definition\(s\) refused$/gm, "")
    .replace(/^blood trap: (\w+) in \S+ at (\S+?): (.*)$/gm, "$3 ($1)\n  at $2")
    .replace(/^emailfn failure: (.*)\n+blood failure: .*$/gm, "render failed: $1")
    .replace(/^blood failure: /gm, "render failed: ")
    .replace(/^\[\w+\] (.*?)(?: \([^()]*\))? at \S+?:\d+:\d+(?: \(expr \d+\))?$/gm, "$1")
    .replace(/^rejected (\w+): (.*)$/gm, "$2 ($1)")
    .replace(/^\s*--> /gm, "  at ")
    .replace(/(^|[\s(])src\/(?=\S+\.blood\b)/gm, "$1")
    .replace(/\n{2,}/g, "\n")
}
