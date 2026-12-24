import { afterAll, describe, expect, test } from "bun:test"
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs"
import { tmpdir } from "node:os"
import { join, resolve } from "node:path"
import { getAdapter } from "../src/adapters/index"
import { tsAdapter } from "../src/adapters/ts"
import { checkTemplates, conciseError } from "../src/core/check"
import { initialParamValues, listTemplateKeys } from "../src/core/runner"
import type { EmailAdapter } from "../src/types"

const cliPath = resolve(import.meta.dir, "../src/cli.ts")
const createdDirs: string[] = []

function tempDir(prefix = "emailfn-check-") {
  const dir = mkdtempSync(join(tmpdir(), prefix))
  createdDirs.push(dir)
  return dir
}

function write(dir: string, relativePath: string, content: string) {
  const target = join(dir, relativePath)
  mkdirSync(join(target, ".."), { recursive: true })
  writeFileSync(target, content)
  return target
}

function runCli(args: string[], cwd: string) {
  const proc = Bun.spawnSync([process.execPath, cliPath, ...args], {
    cwd,
    stdout: "pipe",
    stderr: "pipe",
  })
  return {
    code: proc.exitCode,
    stdout: proc.stdout.toString(),
    stderr: proc.stderr.toString(),
  }
}

afterAll(() => {
  for (const dir of createdDirs) rmSync(dir, { recursive: true, force: true })
})

describe("checkTemplates", () => {
  test("fails a template whose subject or text throws", async () => {
    const dir = tempDir()
    write(
      dir,
      "receipt.ts",
      `export const text = () => { throw new Error("no text") }\nexport default () => "<p/>"`
    )
    const report = await checkTemplates(dir, tsAdapter)
    expect(report.templates[0]).toMatchObject({
      ok: false,
      error: "no text",
      location: expect.stringContaining("receipt.ts"),
    })
  })

  test("renders every template with example/default seeded params and skips partials", async () => {
    const dir = tempDir()
    write(
      dir,
      "marketing/welcome.ts",
      `export type WelcomeProps = {
  /** @example "Ada" */
  name: string
  /** @default 3 */
  count: number
  flag: boolean
  /**
   * @example "example wins"
   * @default "default loses"
   */
  label: string
}

export default function (params: WelcomeProps) {
  if (params.name !== "Ada") throw new Error("example was not applied")
  if (params.count !== 3) throw new Error("default was not applied")
  if (params.flag !== false) throw new Error("boolean fallback was not applied")
  if (params.label !== "example wins") throw new Error("example should beat default")
  return \`<p>\${params.name} \${params.count} \${params.flag} \${params.label}</p>\`
}`
    )
    write(dir, "plain.ts", `export default function () { return "<p>plain</p>" }`)
    write(
      dir,
      "_partial.ts",
      `export default function () { throw new Error("partials must not render") }`
    )
    write(dir, "_helpers/x.ts", `throw new Error("partial folders must not render")`)
    write(dir, ".hidden/y.ts", `throw new Error("dot folders must not render")`)
    write(dir, ".secret.ts", `throw new Error("dotfiles must not render")`)
    write(dir, "notes.md", "not a template")

    const report = await checkTemplates(dir, tsAdapter)
    expect(report.ok).toBe(true)
    expect(report.adapter).toBe("ts")
    expect(report.dir).toBe(dir)
    expect(report.templates.map((result) => result.template)).toEqual([
      "marketing/welcome",
      "plain",
    ])
    expect(report.templates.every((result) => result.ok && result.error === undefined)).toBe(true)
    expect(report.summary).toEqual({ total: 2, passed: 2, failed: 0 })
  })

  test("reports runtime and compile failures with concise messages while continuing", async () => {
    const dir = tempDir()
    write(dir, "good.ts", `export default function () { return "<p>ok</p>" }`)
    write(
      dir,
      "throws.ts",
      `export default function () { throw new Error("missing   API key\\n  at render") }`
    )
    write(dir, "broken.ts", `export default function () { return `)

    const report = await checkTemplates(dir, tsAdapter)
    expect(report.ok).toBe(false)
    expect(report.summary).toEqual({ total: 3, passed: 1, failed: 2 })

    const byName = Object.fromEntries(report.templates.map((result) => [result.template, result]))
    expect(byName.good.ok).toBe(true)
    expect(byName.throws.ok).toBe(false)
    expect(byName.throws.error).toBe("missing API key at render")
    expect(byName.broken.ok).toBe(false)
    expect(byName.broken.error).toContain("broken.ts")
    expect(byName.broken.error).not.toContain("\n")
  })

  test("reports an empty template set as a passing zero summary", async () => {
    const dir = tempDir()
    write(dir, "_partial.ts", `export default function () { return "" }`)
    const report = await checkTemplates(dir, tsAdapter)
    expect(report.ok).toBe(true)
    expect(report.templates).toEqual([])
    expect(report.summary).toEqual({ total: 0, passed: 0, failed: 0 })
  })

  test("uses the same param seeding rules as the viewer", async () => {
    expect(
      initialParamValues({
        first: { type: "string", example: "Ada", default: "Grace" },
        second: { type: "number", default: 7 },
        third: { type: "boolean", example: true, default: false },
        fourth: { type: "string" },
        fifth: { type: "number" },
        sixth: { type: "boolean" },
        seventh: { type: "string", options: ["card", "plain"] },
        optional: { type: "string", optional: true },
      })
    ).toEqual({
      first: "Ada",
      second: 7,
      third: true,
      fourth: "",
      fifth: 0,
      sixth: false,
      seventh: "card",
    })
  })

  test("works with a generated harness adapter", async () => {
    if (!Bun.which("python3")) {
      console.log("SKIP generated harness check: python3 not found")
      return
    }

    const dir = tempDir()
    write(
      dir,
      "welcome.py",
      `# emailfn: name @example "Ada"
def render(name: str):
    return f"<h1>Hello {name}</h1>"
`
    )
    write(
      dir,
      "_helper.py",
      `def helper():
    raise RuntimeError("partials must not render")
`
    )

    const adapter = getAdapter("python")
    expect(listTemplateKeys(dir, adapter)).toEqual(["welcome"])

    const report = await checkTemplates(dir, adapter)
    expect(report.ok).toBe(true)
    expect(report.adapter).toBe("python")
    expect(report.templates.map((result) => result.template)).toEqual(["welcome"])
  })

  test("surfaces adapter render failures from generated harnesses", async () => {
    const dir = tempDir()
    write(dir, "welcome.ts", `export default function () { return "" }`)
    const adapter: EmailAdapter = {
      name: "ts",
      extensions: [".ts"],
      extractParams: () => ({ name: { type: "string", example: "Ada" } }),
      render: async () => {
        throw new Error("harness exited with 2\nstderr details")
      },
      scan: () => [{ name: "welcome", path: "/welcome", type: "file" }],
    }

    const report = await checkTemplates(dir, adapter)
    expect(report.ok).toBe(false)
    expect(report.templates[0].error).toBe("harness exited with 2 stderr details")
  })

  test("truncates overly long errors", () => {
    expect(conciseError("short\n message")).toBe("short message")
    const truncated = conciseError("x".repeat(500))
    expect(truncated.length).toBe(240)
    expect(truncated.endsWith("…")).toBe(true)
    expect(conciseError("")).toBe("Unknown error")
  })
})

describe("emailfn check CLI", () => {
  test("exits 0 and lists passing templates", () => {
    const dir = tempDir()
    write(dir, "welcome.ts", `export default function () { return "<p>ok</p>" }`)
    write(dir, "nested/otp.ts", `export default function () { return "<p>otp</p>" }`)
    write(dir, "_partial.ts", `export default function () { throw new Error("nope") }`)

    const result = runCli(["check", "--dir", dir], dir)
    expect(result.code).toBe(0)
    expect(result.stdout).toContain("✓ nested/otp")
    expect(result.stdout).toContain("✓ welcome")
    expect(result.stdout).not.toContain("partial")
    expect(result.stdout).toContain("2 passed, 0 failed")
  })

  test("exits 1 on failures and prints a concise error per template", () => {
    const dir = tempDir()
    write(dir, "good.ts", `export default function () { return "<p>ok</p>" }`)
    write(dir, "bad.ts", `export default function () { throw new Error("Registration is closed") }`)

    const result = runCli(["check", "--dir", dir], dir)
    expect(result.code).toBe(1)
    expect(result.stdout).toContain("✓ good")
    expect(result.stdout).toContain("✗ bad")
    expect(result.stdout).toContain("Registration is closed")
    expect(result.stdout).toContain("1 passed, 1 failed")
  })

  test("prints a machine-readable report with --json", () => {
    const dir = tempDir()
    write(dir, "good.ts", `export default function () { return "<p>ok</p>" }`)
    write(dir, "bad.ts", `export default function () { throw new Error("boom") }`)

    const result = runCli(["check", "--dir", dir, "--json"], dir)
    expect(result.code).toBe(1)
    const report = JSON.parse(result.stdout)
    expect(report.ok).toBe(false)
    expect(report.adapter).toBe("ts")
    expect(report.summary).toEqual({ total: 2, passed: 1, failed: 1 })
    expect(report.templates).toHaveLength(2)
    expect(report.templates.find((entry: any) => entry.template === "bad").error).toBe("boom")
  })

  test("keeps template logs out of the JSON report and reports where errors come from", () => {
    const dir = tempDir()
    write(
      dir,
      "noisy.ts",
      `export default () => {\n  console.log("debug")\n  throw new Error("boom")\n}`
    )
    const result = runCli(["check", "--dir", dir, "--json"], dir)
    expect(result.stderr).toContain("debug")
    expect(JSON.parse(result.stdout).templates[0]).toMatchObject({
      error: "boom",
      location: expect.stringMatching(/^noisy\.ts:3:/),
    })
  })

  test("init creates a starter that check accepts, and never overwrites it", () => {
    const dir = tempDir()
    const missing = runCli(["dev"], dir)
    expect(missing.code).toBe(1)
    expect(missing.stderr).toContain('Run "emailfn init"')

    const created = runCli(["init"], dir)
    expect(created.code).toBe(0)
    expect(created.stdout).toContain("Created src/emails/welcome.ts")
    expect(runCli(["check"], dir).code).toBe(0)

    const again = runCli(["init"], dir)
    expect(again.code).toBe(1)
    expect(again.stderr).toContain("already exists")
  })

  test("handles an empty directory with a clear message and exit 0", () => {
    const dir = tempDir()
    const result = runCli(["check", "--dir", dir], dir)
    expect(result.code).toBe(0)
    expect(result.stdout).toContain("No templates found")

    const json = runCli(["check", "--dir", dir, "--json"], dir)
    expect(json.code).toBe(0)
    expect(JSON.parse(json.stdout)).toMatchObject({
      ok: true,
      templates: [],
      summary: { total: 0, passed: 0, failed: 0 },
    })
  })

  test("fails clearly when the directory is missing", () => {
    const dir = tempDir()
    const missing = join(dir, "nope")
    const text = runCli(["check", "--dir", missing], dir)
    expect(text.code).toBe(1)
    expect(text.stderr).toContain("Directory does not exist")

    const json = runCli(["check", "--dir", missing, "--json"], dir)
    expect(json.code).toBe(1)
    expect(JSON.parse(json.stdout)).toMatchObject({
      ok: false,
      dir: missing,
      adapter: "ts",
      templates: [],
      summary: { total: 0, passed: 0, failed: 0 },
    })
  })

  test("defaults to ./src/emails and auto-detects the adapter", () => {
    const dir = tempDir()
    write(dir, "src/emails/welcome.ts", `export default function () { return "<p>ok</p>" }`)
    const result = runCli(["check"], dir)
    expect(result.code).toBe(0)
    expect(result.stdout).toContain("✓ welcome")
    expect(result.stdout).toContain("adapter: ts")
  })
})
