/**
 * Renders the fixtures for every language with an installed toolchain and SKIPs the rest.
 *
 *   bun run _checks/smoke-language-adapters.ts            # all languages
 *   bun run _checks/smoke-language-adapters.ts go php     # only these
 */
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs"
import { tmpdir } from "node:os"
import { join } from "node:path"
import { bloodCommand } from "../packages/emailfn/src/adapters/blood/index"
import { getAdapter } from "../packages/emailfn/src/adapters/index"
import { describeError } from "../packages/emailfn/src/core/errors"
import { initialParamValues } from "../packages/emailfn/src/core/runner"
import type { AdapterName } from "../packages/emailfn/src/types"

type Language = AdapterName | "js"

const toolchains: Record<Language, { dir: string; command: string[] }> = {
  ts: { dir: "typescript-emails", command: ["bun", "--version"] },
  js: { dir: "javascript-emails", command: ["bun", "--version"] },
  python: { dir: "python-emails", command: ["python3", "--version"] },
  ruby: { dir: "ruby-emails", command: ["ruby", "--version"] },
  php: { dir: "php-emails", command: ["php", "--version"] },
  go: { dir: "go-emails", command: ["go", "version"] },
  rust: { dir: "rust-emails", command: ["cargo", "--version"] },
  dart: { dir: "dart-emails", command: ["dart", "--version"] },
  java: { dir: "java-emails", command: ["javac", "-version"] },
  csharp: { dir: "csharp-emails", command: ["dotnet", "--version"] },
  blood: { dir: "blood-emails", command: [bloodCommand(), "--version"] },
}

/** Quotes, `$`, and non-ASCII text all have to survive the trip through each language. */
const TRICKY = `Zoë "$5" \\ #{x} 👋`
const HOME = "https://acme.test/home"

/** JavaScript shares the TypeScript adapter. */
function extensionOf(name: Language) {
  return name === "js" ? ".js" : getAdapter(name).extensions[0]
}

async function checkAdapter(name: Language) {
  const adapter = getAdapter(name)
  const dir = join(import.meta.dir, toolchains[name].dir)
  const render = async (template: string, params: Record<string, unknown>) =>
    (await adapter.render(dir, template, params)).html

  // Root template with a shared helper. `broken` next to it must not affect it.
  expectEqual(
    await render("welcome", { name: " carlo ", count: 3, subscribed: true }),
    "<h1>Hello CARLO</h1><p>Count: 3</p><p>Subscribed: yes</p>"
  )

  // Nested template, helper from a partial folder, defaults only the language can evaluate,
  // an unsupported list type, and debug output on stdout.
  const schema = await adapter.extractParams?.(
    join(dir, "marketing", `launch${extensionOf(name)}`)
  )
  expectEqual(await render("marketing/launch", initialParamValues(schema ?? {})), launch("Ana"))
  expectEqual(await render("marketing/launch", { firstName: TRICKY }), launch(TRICKY))
  expectEqual(
    await render("marketing/launch", { firstName: "A", url: "/", note: "hi", ratio: 2.25 }),
    "<p>A|/|hi|2.25|0</p>"
  )

  // Failures name the template's own file.
  const error = await render("broken", {}).then(
    () => null,
    (reason: Error) => describeError(reason, dir)
  )
  if (!error?.toLowerCase().includes("broken.")) {
    throw new Error(`expected an error that mentions the broken file, got: ${error}`)
  }

  await checkDocsExample(name)
}

/**
 * The first code block of each convention page is also the example on the landing page. JavaScript
 * uses the first `js` block of the TypeScript page.
 */
async function checkDocsExample(name: Language) {
  const adapter = getAdapter(name)
  const page = join(
    import.meta.dir,
    "../apps/landing/content/docs/conventions",
    `${name === "ts" || name === "js" ? "typescript" : name}.md`
  )
  const code = readFileSync(page, "utf8").match(
    name === "js" ? /```js\n([\s\S]*?)\n```/ : /```\w+\n([\s\S]*?)\n```/
  )?.[1]
  if (!code) throw new Error(`no code block in ${page}`)

  const dir = mkdtempSync(join(tmpdir(), "emailfn-docs-"))
  try {
    const file = join(dir, `welcome${extensionOf(name)}`)
    writeFileSync(file, code)
    const params = initialParamValues((await adapter.extractParams?.(file)) ?? {})
    if (name === "js") {
      const { html } = await adapter.render(dir, "welcome", params)
      expectEqual(html, "<h1>Welcome, Ada</h1><p>1 item(s) on the free plan</p>")
      return
    }
    expectEqual((await adapter.render(dir, "welcome", params)).html, "<h1>Welcome, Ada</h1>")

    const toggle = Object.keys(params).find((key) => typeof params[key] === "boolean")
    if (!toggle) throw new Error("docs example has no boolean variable")
    params[toggle] = false
    expectEqual((await adapter.render(dir, "welcome", params)).html, "<h1>Welcome back, Ada</h1>")
  } finally {
    rmSync(dir, { recursive: true, force: true })
  }
}

function launch(name: string) {
  return `<p>${name}|${HOME}|none|1.5|0</p>`
}

function expectEqual(actual: string, expected: string) {
  if (actual !== expected) throw new Error(`expected ${expected}\n     got ${actual}`)
}

function isInstalled(command: string[]) {
  if (!Bun.which(command[0])) return false
  // macOS has java and javac stubs on PATH that fail until a JDK is installed.
  return Bun.spawnSync(command, { stdout: "ignore", stderr: "ignore" }).success
}

const requested = process.argv.slice(2) as Language[]
const names = requested.length > 0 ? requested : (Object.keys(toolchains) as Language[])

const results = await Promise.all(
  names.map(async (name) => {
    if (!isInstalled(toolchains[name].command)) {
      console.log(`SKIP ${name}: ${toolchains[name].command[0]} not found`)
      return true
    }
    const harness = join(import.meta.dir, toolchains[name].dir, ".emailfn")
    const startedAt = performance.now()
    try {
      rmSync(harness, { recursive: true, force: true })
      await checkAdapter(name)
      console.log(`PASS ${name} (${((performance.now() - startedAt) / 1000).toFixed(1)}s)`)
      return true
    } catch (error) {
      console.error(`FAIL ${name}: ${error instanceof Error ? error.message : error}`)
      return false
    } finally {
      rmSync(harness, { recursive: true, force: true })
    }
  })
)

if (results.includes(false)) process.exit(1)
