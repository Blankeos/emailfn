import { afterAll, describe, expect, test } from "bun:test"
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs"
import { tmpdir } from "node:os"
import { join } from "node:path"
import { bloodAdapter, bloodCommand } from "../src/adapters/blood/index"
import { extractBloodParams } from "../src/adapters/blood/params"
import { checkTemplates } from "../src/core/check"
import { listTemplateKeys } from "../src/core/runner"
import { createTemplateFromStarter } from "../src/core/templates"

const createdDirs: string[] = []
const hasBlood = !!Bun.which(bloodCommand())

function tempDir() {
  const dir = mkdtempSync(join(tmpdir(), "emailfn-blood-"))
  createdDirs.push(dir)
  return dir
}

function write(dir: string, relativePath: string, content: string) {
  const target = join(dir, relativePath)
  mkdirSync(join(target, ".."), { recursive: true })
  writeFileSync(target, content)
  return target
}

afterAll(() => {
  for (const dir of createdDirs) rmSync(dir, { recursive: true, force: true })
})

/** A receipt that uses most of what a template can. */
const RECEIPT = `// "namespace nope" in a comment, and a brace {
namespace emails.receipt

@derive(Copy, Eq) pub enum Kind { Card, Cash }

pub struct Item {
    /// @example "Mug"
    name: str
    price: f64 = 2.5
}

pub struct Props {
    /// Who paid.
    /// @example "Ada"
    pub name: str
    count: i64 = 3
    size: u8 = 5u8,
    vip: bool = false
    note: Option<str>
    home: str = emails.brand.HOME
    label: str = "a, \\"b\\" }"
    greeting: str = "Hi $$5"
    r#type: str = "paid"
    tags: Vec<str> = ["a", "b"]
    /// @example [{ name: "Beans", price: 12 }, { name: "Cup" }]
    items: Vec<Item>
    extras: Option<Vec<Item>>
    kind: Kind = .Card
    codes: Map<str, i64> = Map.new()
}

fn Item.row(item: Item) -> str { "<li>\${item.name} \${item.price}</li>" }

pub fn render(props: Props) -> str {
    let rows = ""
    for item in props.items { rows.push(item.row()) }
    let note = props.note ?? "none"
    let extras = if props.extras is .Some(list) { list.len() } else { 0 }
    "\${props.name}|\${props.count}|\${props.size}|\${props.vip}|$note|\${props.home}|\${props.label}|\${props.greeting}|\${props.r#type}|\${props.tags.len()}|$extras|$rows\${emails.brand.footer("}")}"
}

pub fn subject(props: Props) -> str { "Receipt for \${props.name}" }
pub fn text(move props: Props) -> str { props.name }
`

const BRAND = `namespace emails.brand
pub const HOME: str = "https://acme.test"
pub fn footer(end: str) -> str { "<footer>$end</footer>" }
`

describe("Blood variables", () => {
  test("reads types, comments and defaults from the struct", () => {
    const item = {
      type: "object",
      fields: {
        name: { type: "string", example: "Mug" },
        price: { type: "number", default: 2.5 },
      },
    }
    const schema: unknown = extractBloodParams(write(tempDir(), "receipt.blood", RECEIPT))
    expect(schema).toEqual({
      name: { type: "string", description: "Who paid.", example: "Ada" },
      count: { type: "number", default: 3 },
      size: { type: "number", default: 5 },
      vip: { type: "boolean", default: false },
      note: { type: "string", optional: true },
      home: { type: "string", optional: true },
      label: { type: "string", default: 'a, "b" }' },
      greeting: { type: "string", default: "Hi $5" },
      type: { type: "string", default: "paid" },
      tags: { type: "list", item: { type: "string" }, default: ["a", "b"] },
      items: {
        type: "list",
        item,
        example: [{ name: "Beans", price: 12 }, { name: "Cup" }],
      },
      extras: { type: "list", item, optional: true },
    })
  })

  test("reads one-line structs, and never throws for other shapes", () => {
    const read = (source: string): unknown =>
      extractBloodParams(write(tempDir(), "email.blood", source))
    expect(
      read(
        `pub struct Who { name: str, age: u32 = 30 }\npub fn render(who: Who) -> str { who.name }`
      )
    ).toEqual({ name: { type: "string" }, age: { type: "number", default: 30 } })
    for (const source of [
      "",
      `pub fn render() -> str { "hi" }`,
      `pub fn render(name: str) -> str { name }`,
      `pub fn render(props: Missing) -> str { "" }`,
      `pub struct Props { name: `,
      `pub fn render(props: Props) -> str { "\${`,
    ]) {
      expect(read(source)).toEqual({})
    }
  })

  test("lists templates, not packages, helpers or tests", () => {
    const dir = tempDir()
    write(dir, "package.blood", `Package { name: "mail" }`)
    write(dir, "welcome.blood", `pub fn render() -> str { "hi" }`)
    write(dir, "_partials/brand.blood", BRAND)
    write(dir, "brand_tests.blood", `test "x" { assert true }`)
    expect(listTemplateKeys(dir, bloodAdapter)).toEqual(["welcome"])
  })
})

describe.skipIf(!hasBlood)("Blood rendering", () => {
  test("renders variables, defaults, lists, helpers, subject and text", async () => {
    const dir = tempDir()
    write(dir, "receipt.blood", RECEIPT)
    write(dir, "_partials/brand.blood", BRAND)
    write(dir, "_partials/unused.blood", "namespace emails.unused\nfn broken( {")

    const name = `Zoë "$5" \\ \${x} </p> 👋`
    expect(
      await bloodAdapter.render(dir, "receipt", {
        name,
        items: [{ name: "Mug", price: 9 }, { name: "Cup" }],
      })
    ).toEqual({
      html: `${name}|3|5|false|none|https://acme.test|a, "b" }|Hi $5|paid|2|0|<li>Mug 9.0</li><li>Cup 2.5</li><footer>}</footer>`,
      subject: `Receipt for ${name}`,
      text: name,
    })
    const changed = await bloodAdapter.render(dir, "receipt", {
      name: "Al",
      note: "hey",
      home: "/",
      tags: [],
      items: [],
      extras: [{ name: "x" }],
    })
    expect(changed.html).toBe(`Al|3|5|false|hey|/|a, "b" }|Hi $5|paid|0|1|<footer>}</footer>`)
  }, 120_000)

  test("picks up edits, and explains errors with their file and line", async () => {
    const dir = tempDir()
    const template = (body: string) =>
      write(
        dir,
        "marketing/launch.blood",
        `namespace emails.launch
pub struct Bad { code: i64 }
pub struct Props { count: i64 = 0 }
pub fn render(props: Props) -> str fails { Bad } {
    let xs: Vec<i64> = [1, 2]
    ${body}
}
`
      )
    const error = (params = {}) =>
      bloodAdapter.render(dir, "marketing/launch", params).then(
        () => "",
        (reason: Error) => reason.message
      )

    template(`emails.brand.footer("a")`)
    const brand = write(dir, "_brand.blood", BRAND)
    expect((await bloodAdapter.render(dir, "marketing/launch", {})).html).toBe("<footer>a</footer>")
    writeFileSync(brand, BRAND.replace("<footer>", "<footer>new "))
    expect((await bloodAdapter.render(dir, "marketing/launch", {})).html).toBe(
      "<footer>new a</footer>"
    )
    expect(await error({ count: 1.5 })).toBe(`"count" must be i64, but it got Number.`)

    template("nope()")
    expect(await error()).toContain("at marketing/launch.blood:6:5")
    template(`"\${xs[props.count.to_u64() + 5]}"`)
    expect(await error()).toContain("at marketing/launch.blood:6")
    template("fail Bad { code: 42 }")
    expect(await error()).toContain("code: 42")
  }, 120_000)

  test("the starter passes check, in folders and with awkward names", async () => {
    const dir = tempDir()
    createTemplateFromStarter(dir, "welcome", "welcome", bloodAdapter)
    createTemplateFromStarter(dir, "marketing/2-for-1", "welcome", bloodAdapter)
    const report = await checkTemplates(dir, bloodAdapter)
    expect(report.templates.map(({ template, error }) => [template, error])).toEqual([
      ["marketing/2-for-1", undefined],
      ["welcome", undefined],
    ])
    expect((await bloodAdapter.render(dir, "welcome", { first_name: "Ada" })).subject).toBe(
      "Welcome aboard, Ada"
    )
  }, 120_000)
})
