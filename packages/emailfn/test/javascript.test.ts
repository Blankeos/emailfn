import { afterAll, describe, expect, test } from "bun:test"
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs"
import { tmpdir } from "node:os"
import { join } from "node:path"
import { detectAdapters, getAdapter } from "../src/adapters/index"
import { tsAdapter } from "../src/adapters/ts/index"
import { extractParams } from "../src/adapters/ts/params"
import { checkTemplates } from "../src/core/check"
import { findEmailFile, getEmailFiles } from "../src/core/fileTree"
import { listTemplateKeys } from "../src/core/runner"
import { createTemplateFromStarter, templateStarters } from "../src/core/templates"

const createdDirs: string[] = []

function tempDir() {
  const dir = mkdtempSync(join(tmpdir(), "emailfn-js-"))
  createdDirs.push(dir)
  return dir
}

function write(dir: string, relativePath: string, content: string) {
  const target = join(dir, relativePath)
  mkdirSync(join(target, ".."), { recursive: true })
  writeFileSync(target, content)
  return target
}

function schemaOf(source: string, name = "email.js"): unknown {
  return extractParams(write(tempDir(), name, source))
}

afterAll(() => {
  for (const dir of createdDirs) rmSync(dir, { recursive: true, force: true })
})

const everyField = {
  name: { type: "string", description: "Who it is for.", example: "Ada" },
  plan: { type: "string", options: ["free", "pro"], default: "free" },
  seats: { type: "number", default: 3, description: "Paid seats." },
  trial: { type: "boolean", optional: true },
}

describe("JSDoc variables", () => {
  test("reads @param props.name", () => {
    expect(
      schemaOf(`/**
 * Sent after someone signs up.
 * @param {object} props
 * @param {string} props.name - Who it is for.
 * @param {"free" | "pro"} [props.plan="free"]
 * @param {number} [props.seats=3] Paid seats.
 * @param {boolean} [props.trial]
 * @returns {string}
 * @example welcome({ name: "Ada" })
 */
export default function welcome(props) { return props.name }`)
    ).toEqual(everyField)
  })

  test("reads a @typedef, with tags after each property or on its line", () => {
    expect(
      schemaOf(`/**
 * @typedef {Object} WelcomeProps
 * @property {String} name Who it is for. @example "Ada"
 * @property {"free" | "pro"} plan
 * @default "free"
 * @property {number} seats Paid seats.
 *   @default 3
 * @property {boolean=} trial
 */

/** @param {WelcomeProps} props */
const welcome = (props) => props.name
export default welcome`)
    ).toEqual(everyField)
  })

  test("reads inline object types, and a @typedef with no @param or after the code", () => {
    const expected = { name: { type: "string" }, count: { type: "number", optional: true } }
    expect(
      schemaOf(`/** @param {{ name: string, count?: number }} props */
export default ({ name, count }) => name + count`)
    ).toEqual(expected)
    expect(
      schemaOf(`export default (props) => props.name
/** @typedef {{
 *   name: string,
 *   count?: number,
 * }} WelcomeProps */`)
    ).toEqual(expected)
  })

  test("reads lists of values and of objects", () => {
    const item = {
      type: "object",
      fields: { name: { type: "string" }, price: { type: "number" } },
    }
    const example = [{ name: "Beans", price: 12 }]
    const schema = schemaOf(`/**
 * @typedef {object} Item
 * @property {string} name
 * @property {number} price
 */
/**
 * @param {object} props
 * @param {Item[]} props.items
 * @param {Array.<Item>} props.more
 * @param {{ name: string, price: number }[]} props.inline
 * @param {object[]} props.dotted
 * @param {string} props.dotted[].name
 * @param {number} props.dotted[].price
 * @param {string[]} [props.tags=["a", 'b']]
 * @param {Array} props.unknown
 * @param {object} props.user
 * @example receipt({ items: [{ name: "Beans", price: 12 }], tags: "wrong type" })
 */
export default function receipt(props) {}`)
    expect(schema).toEqual({
      items: { type: "list", item, example },
      more: { type: "list", item },
      inline: { type: "list", item },
      dotted: { type: "list", item },
      tags: { type: "list", item: { type: "string" }, default: ["a", "b"] },
    })
  })

  test("leaves defaults that only the template can run to the template", () => {
    expect(
      schemaOf(`/**
 * @param {object} props
 * @param {string} [props.date=new Date().toISOString()]
 * @param {?string} [props.note=null]
 */
export default (props) => ""`)
    ).toEqual({
      date: { type: "string", optional: true },
      note: { type: "string", optional: true },
    })
  })

  test("without comments, uses the names the function reads", () => {
    const guessed = {
      name: { type: "string", default: "there" },
      count: { type: "number", default: 2 },
      url: { type: "string" },
      sentAt: { type: "string", optional: true },
    }
    const names = `{ name = "there", count = 2, url: link, sentAt = new Date(), items = [], user, tags, ...rest }`
    const body = `return name.trim() + link + user.name + tags.map(String)`
    expect(schemaOf(`export default function (${names}) { ${body} }`)).toEqual(guessed)
    expect(schemaOf(`export default function (props) { const ${names} = props; ${body} }`)).toEqual(
      guessed as never
    )
    expect(schemaOf("export default (p) => p.name.trim() + p.url + p.items.map(String)")).toEqual({
      name: { type: "string" },
      url: { type: "string" },
    })
  })

  test("never throws for templates with no variables or broken comments", () => {
    for (const source of [
      "",
      `export default () => "<p>hi</p>"`,
      `export default "<p>hi</p>"`,
      `/** @param {{ name: string props */ export default (props) => ""`,
      `/** @param */ export default (props) => ""`,
      `/** @typedef */ export default function () {`,
    ]) {
      expect(schemaOf(source)).toEqual({})
    }
  })

  test("reads module.exports and .mjs", () => {
    const docs = "/** @param {{ name: string }} props */\n"
    expect(schemaOf(`${docs}module.exports = (props) => props.name`)).toEqual({
      name: { type: "string" },
    })
    expect(schemaOf(`${docs}export default (props) => props.name`, "email.mjs")).toEqual({
      name: { type: "string" },
    })
  })
})

describe("JavaScript templates", () => {
  test("render with helpers, defaults, subject and text", async () => {
    const dir = tempDir()
    write(dir, "_footer.js", `export default () => "<footer>Acme</footer>"`)
    write(
      dir,
      "marketing/launch.js",
      `import footer from "../_footer.js"
/** @param {{ name: string }} props */
export const subject = ({ name }) => "Hi " + name
export const text = "Plain"
/**
 * @param {object} props
 * @param {string} [props.name="you"]
 */
export default (props) => "<p>" + props.name + "</p>" + footer()`
    )
    write(
      dir,
      "old.js",
      `module.exports = ({ name = "x" }) => "<p>" + name + "</p>"
module.exports.subject = "Old"`
    )
    write(dir, "new.mjs", `export default () => "<p>new</p>"`)

    expect(listTemplateKeys(dir, tsAdapter)).toEqual(["marketing/launch", "new", "old"])
    expect(detectAdapters(dir)).toEqual([tsAdapter])
    expect((await checkTemplates(dir, tsAdapter)).summary).toEqual({
      total: 3,
      passed: 3,
      failed: 0,
    })
    expect(await tsAdapter.render(dir, "marketing/launch", {})).toEqual({
      html: "<p>you</p><footer>Acme</footer>",
      subject: "Hi you",
      text: "Plain",
    })
    expect((await tsAdapter.render(dir, "old", {})).subject).toBe("Old")
  })

  test("lists one template per name: .ts wins, and .d.ts is not a template", async () => {
    const dir = tempDir()
    write(dir, "welcome.js", `export default () => "js"`)
    write(dir, "welcome.ts", `export default () => "ts"`)
    write(dir, "sub/alone.js", `export default () => "alone"`)
    write(dir, "sub/alone.d.ts", "export default function (): string")

    const ignored: string[][] = []
    const files = getEmailFiles(dir, tsAdapter.extensions, undefined, (...pair) =>
      ignored.push(pair)
    )
    expect(files.map((file) => [file.path, file.extension])).toEqual([
      ["/sub", undefined],
      ["/welcome", ".ts"],
    ])
    expect(files[0].children?.map((file) => [file.path, file.extension])).toEqual([
      ["/sub/alone", ".js"],
    ])
    expect(ignored).toEqual([["welcome.js", "welcome.ts"]])
    expect((await tsAdapter.render(dir, "welcome", {})).html).toBe("ts")
    expect(findEmailFile(dir, "alone", tsAdapter.extensions)).toBe(join(dir, "sub/alone.js"))
    expect(findEmailFile(dir, "sub/alone.d", tsAdapter.extensions)).toBeNull()
  })

  test("starters match their TypeScript versions", async () => {
    const dir = tempDir()
    expect(getAdapter("js")).toBe(tsAdapter)
    for (const { id } of templateStarters) {
      const js = createTemplateFromStarter(dir, `js/${id}.js`, id, tsAdapter)
      const ts = createTemplateFromStarter(dir, `ts/${id}`, id, tsAdapter)
      expect(js).toEqual({ template: `js/${id}`, path: join(dir, `js/${id}.js`) })
      expect(extractParams(js.path)).toEqual(extractParams(ts.path))
      expect(await tsAdapter.render(dir, js.template, {})).toEqual(
        await tsAdapter.render(dir, ts.template, {})
      )
    }
  })

  test("new templates follow a JavaScript folder and never share a name", () => {
    const dir = tempDir()
    createTemplateFromStarter(dir, "welcome.js", "blank", tsAdapter)
    expect(createTemplateFromStarter(dir, "second", "blank", tsAdapter).path).toEndWith("second.js")
    createTemplateFromStarter(dir, "third.ts", "blank", tsAdapter)
    expect(createTemplateFromStarter(dir, "fourth", "blank", tsAdapter).path).toEndWith("fourth.ts")
    expect(() => createTemplateFromStarter(dir, "welcome.ts", "blank", tsAdapter)).toThrow(
      /already exists/
    )
    expect(readFileSync(join(dir, "welcome.js"), "utf8")).toContain("@param")
  })
})

test("init --adapter js, then check, from the command line", () => {
  const dir = tempDir()
  const run = (...args: string[]) => {
    const result = Bun.spawnSync(["bun", join(import.meta.dir, "../src/cli.ts"), ...args], {
      cwd: dir,
    })
    return { code: result.exitCode, out: String(result.stdout), err: String(result.stderr) }
  }
  expect(run("init", "--adapter", "js").out).toContain("Created src/emails/welcome.js")
  write(dir, "src/emails/welcome.ts", `export default () => "<p>ts</p>"`)
  const check = run("check", "--adapter", "js", "--json")
  expect(check.code).toBe(0)
  expect(check.err).toContain("Ignoring welcome.js, because welcome.ts has the same name.")
  expect(JSON.parse(check.out).summary.total).toBe(1)
})
