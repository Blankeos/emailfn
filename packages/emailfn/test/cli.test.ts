import { afterAll, describe, expect, test } from "bun:test"
import { existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs"
import { tmpdir } from "node:os"
import { dirname, join, resolve } from "node:path"
import { version } from "../package.json"
import { GUIDE } from "../src/core/help"

const cliPath = resolve(import.meta.dir, "../src/cli.ts")
const createdDirs: string[] = []

/** A project folder, with templates written to `src/emails`. */
function project(templates: Record<string, string> = {}) {
  const cwd = mkdtempSync(join(tmpdir(), "emailfn-cli-"))
  createdDirs.push(cwd)
  for (const [name, content] of Object.entries(templates)) {
    const path = join(cwd, "src/emails", name)
    mkdirSync(dirname(path), { recursive: true })
    writeFileSync(path, content)
  }
  return cwd
}

function run(cwd: string, ...args: string[]) {
  const proc = Bun.spawnSync([process.execPath, cliPath, ...args], { cwd })
  return {
    code: proc.exitCode,
    stdout: proc.stdout.toString(),
    stderr: proc.stderr.toString(),
  }
}

afterAll(() => {
  for (const dir of createdDirs) rmSync(dir, { recursive: true, force: true })
})

const GREETING = `export type Props = {
  /** @example "Ada" */
  name: string
  /** @default 2 */
  count: number
}
console.log("noise")
export const subject = ({ name }: Props) => \`Hi \${name}\`
export default ({ name, count }: Props) => \`<p>\${name} \${count}</p>\``

describe("help", () => {
  test("the guide's template and commands work as printed", () => {
    const cwd = project()
    const guide = run(cwd)
    expect(guide).toMatchObject({ code: 0, stderr: "" })
    expect(guide.stdout).toBe(run(cwd, "--help").stdout)

    const example = GUIDE.slice(GUIDE.indexOf("  // src/emails"), GUIDE.indexOf("  @example fills"))
    mkdirSync(join(cwd, "src/emails"), { recursive: true })
    writeFileSync(join(cwd, "src/emails/welcome.ts"), example.replace(/^ {2}/gm, ""))
    expect(run(cwd, "check").code).toBe(0)
    expect(run(cwd, "render", "welcome").stdout).toBe("<h1>Welcome, Ada!</h1>\n")
    expect(run(cwd, "render", "welcome", "--subject").stdout).toBe("Welcome, Ada\n")
  })

  test("prints the package's version", () => {
    expect(run(project(), "-V").stdout.trim()).toBe(version)
  })

  test("usage errors point at the command's own help", () => {
    const result = run(project(), "check", "./emails")
    expect(result.code).toBe(1)
    expect(result.stderr).toContain('See "emailfn check --help"')
  })
})

describe("init", () => {
  test("names the template and what is in it", () => {
    const cwd = project()
    const result = run(cwd, "init", "billing/receipt")
    expect(result.stdout).toContain("emailfn render billing/receipt")
    const source = readFileSync(join(cwd, "src/emails/billing/receipt.ts"), "utf8")
    expect(source).toContain("function receiptEmail(params: ReceiptEmailProps)")
    expect(run(cwd, "check").code).toBe(0)

    const again = run(cwd, "init", "billing/receipt")
    expect(again.code).toBe(1)
    expect(again.stderr).toContain("emailfn init <name>")
  })

  test("starts from the starter with that name, or a blank page", () => {
    const cwd = project()
    run(cwd, "init", "auth/otp")
    run(cwd, "init", "receipt")
    expect(run(cwd, "render", "auth/otp").stdout).toContain("482913")
    expect(run(cwd, "render", "receipt").stdout).toContain("Write your email HTML here")
  })

  test("keeps a name's extension from doubling up", () => {
    const cwd = project()
    expect(run(cwd, "init", "note.js", "--adapter", "js").code).toBe(0)
    expect(existsSync(join(cwd, "src/emails/note.js"))).toBe(true)
  })
})

describe("render", () => {
  const cwd = project({
    "greeting.ts": GREETING,
    "broken.ts": `export default () => { throw new Error("no luck") }`,
    "bad-subject.ts": `export const subject = () => { throw new Error("no subject") }
export default () => "<p>ok</p>"`,
  })

  test("prints only the HTML on stdout, using the preview's values", () => {
    const result = run(cwd, "render", "greeting")
    expect(result.code).toBe(0)
    expect(result.stdout).toBe("<p>Ada 2</p>\n")
    expect(result.stderr).toContain("noise")
  })

  test("takes props, and says when one is not declared", () => {
    const result = run(cwd, "render", "greeting", "--props", '{"name":"Lin","nmae":"x"}')
    expect(result.stdout).toBe("<p>Lin 2</p>\n")
    expect(result.stderr).toContain("does not declare these props: nmae")
    expect(run(cwd, "render", "greeting", "--props", "[1]").code).toBe(1)
  })

  test("takes a file path, and prints everything as JSON", () => {
    const result = run(cwd, "render", "src/emails/greeting.ts", "--json")
    expect(JSON.parse(result.stdout)).toEqual({
      ok: true,
      template: "greeting",
      props: { name: "Ada", count: 2 },
      subject: "Hi Ada",
      html: "<p>Ada 2</p>",
    })
  })

  test("explains failures and exits 1", () => {
    expect(run(cwd, "render", "broken")).toMatchObject({
      code: 1,
      stdout: "",
      stderr: expect.stringContaining("broken.ts:1:"),
    })
    expect(run(cwd, "render", "nope").stderr).toContain("bad-subject, broken, greeting")
    expect(run(cwd, "render", "greeting", "--text").stderr).toContain('Export "text"')

    const badSubject = run(cwd, "render", "bad-subject")
    expect(badSubject).toMatchObject({ code: 1, stdout: "<p>ok</p>\n" })
    expect(badSubject.stderr).toContain("subject failed: no subject")

    const missing = run(project(), "render", "welcome", "--json")
    expect(missing.code).toBe(1)
    expect(JSON.parse(missing.stdout)).toMatchObject({
      ok: false,
      error: expect.stringContaining("emailfn init"),
    })
  })
})
