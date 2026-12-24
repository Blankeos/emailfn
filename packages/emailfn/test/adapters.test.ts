import { afterAll, describe, expect, test } from "bun:test"
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs"
import { tmpdir } from "node:os"
import { join } from "node:path"
import { extractCsharpParams } from "../src/adapters/csharp/params"
import { extractDartParams } from "../src/adapters/dart/params"
import { createGeneratedHarnessAdapter } from "../src/adapters/generated"
import { extractGoParams } from "../src/adapters/go/params"
import { parseHarnessOutput, runHarness } from "../src/adapters/harness"
import { getAdapter } from "../src/adapters/index"
import { extractJavaParams } from "../src/adapters/java/params"
import { type LiteralLanguage, parseCodeLiteral } from "../src/adapters/literals"
import { extractPhpParams } from "../src/adapters/php/params"
import { extractPythonParams } from "../src/adapters/python/params"
import { extractRubyParams } from "../src/adapters/ruby/params"
import { extractRustParams } from "../src/adapters/rust/params"
import { collectSources } from "../src/adapters/sources"
import { tsAdapter } from "../src/adapters/ts/index"
import { extractParams } from "../src/adapters/ts/params"
import { splitTopLevel } from "../src/core/ast"
import type { ParamDef } from "../src/types"

const createdDirs: string[] = []

function tempDir(prefix = "emailfn-adapters-") {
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

afterAll(() => {
  for (const dir of createdDirs) rmSync(dir, { recursive: true, force: true })
})

describe("TypeScript adapter", () => {
  test("extracts nullable union types, optional fields, descriptions, and split JSDoc blocks", () => {
    const dir = tempDir()
    const file = write(
      dir,
      "welcome.ts",
      `export type WelcomeProps = {
  /** Recipient name. @example "Ada" */
  /** @default "Friend" */
  name: string
  /** @example 3 */
  credits: number | null
  /** @default false */
  enabled?: boolean | undefined
  /** @example "a" */
  label: (string | null)
  /** @example "card" */
  kind: "card" | "plain"
  mixed: number | string
}
`
    )

    expect(extractParams(file)).toEqual({
      name: { type: "string", default: "Friend", example: "Ada", description: "Recipient name." },
      credits: { type: "number", example: 3 },
      enabled: { type: "boolean", default: false, optional: true },
      label: { type: "string", example: "a" },
      kind: { type: "string", example: "card", options: ["card", "plain"] },
      mixed: { type: "string" },
    })
  })

  test("renders templates with defaults applied and preserves value types", async () => {
    const dir = tempDir()
    write(
      dir,
      "marketing/welcome.ts",
      `export type WelcomeProps = {
  /** @example "Friend" */
  name: string
  /** @default 3 */
  count?: number
  /** @default false */
  enabled?: boolean
}

export default function (props: WelcomeProps) {
  return \`<p>\${props.name}:\${props.count}:\${String(props.enabled)}</p>\`
}`
    )

    expect((await tsAdapter.render(dir, "marketing/welcome", { name: "Ada" })).html).toBe(
      "<p>Ada:3:false</p>"
    )
    expect(tsAdapter.extractParams?.(join(dir, "marketing/welcome.ts"))).toEqual({
      name: { type: "string", example: "Friend" },
      count: { type: "number", default: 3, optional: true },
      enabled: { type: "boolean", default: false, optional: true },
    })
    await expect(tsAdapter.render(dir, "missing", {})).rejects.toThrow(/not found/i)
  })
})

describe("TypeScript props lookup", () => {
  const extract = (source: string) => extractParams(write(tempDir(), "t.ts", source))

  test("reads the default export's argument from interfaces, extends, and inline types", () => {
    const expected = { name: { type: "string" }, count: { type: "number", optional: true } }
    const base = "interface Base { name: string }\n"
    expect(
      extract(`${base}interface P extends Base { count?: number }
export default function t(p: P) { return "" }`)
    ).toEqual(expected as any)
    expect(
      extract(`${base}type P = Base & { count?: number }
const t = ({ name }: P) => name
export default t`)
    ).toEqual(expected as any)
    expect(extract(`export default (p: { name: string; count?: number }) => ""`)).toEqual(
      expected as any
    )
  })

  test("ignores other *Props types when the render function names its own", () => {
    expect(
      extract(`export type ButtonProps = { href: string }
export type MailProps = { name: string }
export default function t(p: MailProps) { return "" }`)
    ).toEqual({ name: { type: "string" } })
  })

  test("offers literal unions as options and leaves out objects", () => {
    expect(
      extract(`type Plan = "free" | "pro"
type P = { plan: Plan; size?: 1 | 2; owner: { id: string }; at: Date; on: true | false }
export default function t(p: P) { return "" }`)
    ).toEqual({
      plan: { type: "string", options: ["free", "pro"] },
      size: { type: "number", options: [1, 2], optional: true },
      on: { type: "boolean" },
    })
  })

  test("reads every way to write a list", () => {
    const text: ParamDef = { type: "list", item: { type: "string" } }
    expect(
      extract(`import type { Remote } from "./remote"
type Names = string[]
interface Line {
  /** @example 2 */
  quantity: number
  note?: string
}
type Comment = { body: string; replies: Comment[] }
type P = {
  a: string[]; b: readonly string[]; c: Array<string>; d: ReadonlyArray<string>; e: Names | null
  size?: ("s" | "m")[]
  lines: Line[]
  comments: Comment[]
  grid: string[][]
  remote: Remote[]
}
export default function t(p: P) { return "" }`)
    ).toEqual({
      a: text,
      b: text,
      c: text,
      d: text,
      e: text,
      size: { type: "list", item: { type: "string", options: ["s", "m"] }, optional: true },
      lines: {
        type: "list",
        item: {
          type: "object",
          fields: {
            quantity: { type: "number", example: 2 },
            note: { type: "string", optional: true },
          },
        },
      },
      comments: { type: "list", item: { type: "object", fields: { body: { type: "string" } } } },
    })
  })

  test("reads list examples written as code or JSON, and never runs them", () => {
    const schema = extract(`type P = {
  /**
   * What was ordered.
   * @example
   * [
   *   { name: 'Beans', "price": -4.5, to: "a@example.com", gift: null },
   *   { name: "Mug", tags: ["new"], sold: true },
   * ]
   */
  code: { name: string }[]
  /** @default ["a", "b"] */
  json: string[]
  /** @example [process.exit(1)] */
  call: string[]
  /** @example [oops */
  broken: string[]
}
export default function t(p: P) { return "" }`)
    expect(schema.code.description).toBe("What was ordered.")
    expect(schema.code.example).toEqual([
      { name: "Beans", price: -4.5, to: "a@example.com", gift: null },
      { name: "Mug", tags: ["new"], sold: true },
    ])
    expect(schema.json.default).toEqual(["a", "b"])
    expect(schema.call).not.toHaveProperty("example")
    expect(schema.broken).not.toHaveProperty("example")
  })
})

describe("TypeScript rendering", () => {
  const renderError = async (source: string) => {
    const dir = tempDir()
    write(dir, "t.ts", source)
    return tsAdapter.render(dir, "t", {}).then(
      () => "rendered",
      (error: Error) => error.message
    )
  }

  test("explains missing exports and wrong return values", async () => {
    expect(await renderError("export const a = 1")).toContain("t.ts needs a default export")
    expect(await renderError("export default () => {}")).toContain("it returned undefined")
    expect(await renderError("export default () => [1]")).toContain("it returned an array")
  })

  test("renders optional subject and text exports with the same props", async () => {
    const dir = tempDir()
    write(
      dir,
      "t.ts",
      `type P = {
  name: string
  /** @default "Sam" */
  from: string
}
export const subject = (p: P) => p.from + " invited " + p.name
export const text = "See you there"
export default (p: P) => "<p>" + p.name + "</p>"`
    )
    expect(await tsAdapter.render(dir, "t", { name: "Ada" })).toEqual({
      html: "<p>Ada</p>",
      subject: "Sam invited Ada",
      text: "See you there",
    })
  })

  test("keeps the HTML when subject or text fails, and ignores unrelated exports", async () => {
    const dir = tempDir()
    write(
      dir,
      "broken.ts",
      `export const subject = () => { throw new Error("no items") }
export const text = () => 42
export default () => "<p>ok</p>"`
    )
    const broken = await tsAdapter.render(dir, "broken", {})
    expect(broken.html).toBe("<p>ok</p>")
    expect(broken).not.toHaveProperty("subject")
    expect(String(broken.errors?.subject)).toContain("no items")
    expect(String(broken.errors?.text)).toContain('"text" in broken.ts must be a string')

    write(dir, "styles.ts", `export const text = { color: "red" }\nexport default () => "<p/>"`)
    expect(await tsAdapter.render(dir, "styles", {})).toEqual({ html: "<p/>" })
  })

  test("keeps import.meta paths pointing at the template folder", async () => {
    const dir = tempDir()
    write(dir, "logo.svg", "<svg/>")
    write(
      dir,
      "t.ts",
      `import { readFileSync } from "node:fs"
export default () => readFileSync(import.meta.dir + "/logo.svg", "utf8") + readFileSync(new URL("./logo.svg", import.meta.url), "utf8")`
    )
    expect((await tsAdapter.render(dir, "t", {})).html).toBe("<svg/><svg/>")
  })
})

describe("code literals", () => {
  const cases: [LiteralLanguage, string, unknown][] = [
    ["python", "'it\\'s'", "it's"],
    ["python", 'r"C:\\d"', "C:\\d"],
    ["python", '"""a "b" c"""', 'a "b" c'],
    ["python", "-1_000", -1000],
    ["python", "True", true],
    ["java", "10L", 10],
    ["java", "1.5f", 1.5],
    ["java", "0xFF", 255],
    ["csharp", "9.99m", 9.99],
    ["csharp", '@"a\\b ""q"""', 'a\\b "q"'],
    ["php", "'$5 \\n'", "$5 \\n"],
    ["ruby", '"a\\tb"', "a\tb"],
    ["dart", "r'$x'", "$x"],
    ["dart", "'\\u{1F44B}'", "👋"],
  ]
  for (const [language, raw, value] of cases) {
    test(`${language} ${raw}`, () => {
      expect(parseCodeLiteral(raw, language)).toEqual({ kind: "value", value } as any)
    })
  }

  test("does not guess at expressions or null", () => {
    const expressions: [LiteralLanguage, string][] = [
      ["python", "BASE_URL"],
      ["python", 'f"{x}"'],
      ["java", '"a" + B'],
      ["php", '"$name"'],
      ["ruby", '"#{x}"'],
      ["dart", "'$x'"],
      ["csharp", '$"{x}"'],
    ]
    for (const [language, raw] of expressions) {
      expect(parseCodeLiteral(raw, language).kind).toBe("expression")
    }
    expect(parseCodeLiteral("None", "python").kind).toBe("null")
    expect(parseCodeLiteral("nil", "ruby").kind).toBe("null")
  })

  test("params with a default only the language can evaluate stay optional", async () => {
    const file = write(
      tempDir(),
      "t.py",
      `def render(url: str = BASE_URL, note: Optional[str] = None, count: "int | None" = None, tags: list = []):
    return ""
`
    )
    expect(await extractPythonParams(file)).toEqual({
      url: { type: "string", optional: true },
      note: { type: "string", optional: true },
      count: { type: "number", optional: true },
    })
  })
})

describe("source collection", () => {
  test("includes only the helpers a template uses, transitively, closest first", () => {
    const dir = tempDir()
    const template = write(dir, "marketing/launch.x", "def launch uses button")
    write(dir, "marketing/other.x", "def other broken")
    write(dir, "_shared/button.x", "def button uses theme")
    write(dir, "theme.x", "def theme root")
    write(dir, "marketing/_theme.x", "def theme near")
    const paths = collectSources(dir, template, {
      extension: ".x",
      declares: ({ source }) => [source.split(" ")[1]],
    }).map(({ path }) => path.slice(dir.length + 1))
    expect(paths).toEqual(["marketing/launch.x", "_shared/button.x", "marketing/_theme.x"])
  })
})

describe("Java param extraction", () => {
  test("reads each field's own block doc tags and initializer defaults", async () => {
    const dir = tempDir()
    const file = write(
      dir,
      "welcome.java",
      `class Welcome {
  static class Props {
    /** @example "Friend" */
    public String name;

    /** @example 3 */
    public int count;

    /** @example true */
    public boolean subscribed = false;

    public Integer credits;
    public Boolean active = true;
  }
  static String render(Props props) { return ""; }
}`
    )

    expect(await extractJavaParams(file)).toEqual({
      name: { type: "string", example: "Friend" },
      count: { type: "number", example: 3 },
      subscribed: { type: "boolean", example: true, default: false },
      credits: { type: "number" },
      active: { type: "boolean", default: true },
    })
  })
})

describe("C# param extraction", () => {
  test("handles property defaults, ignored expression bodies, fields, and block docs", async () => {
    const dir = tempDir()
    const file = write(
      dir,
      "welcome.cs",
      `public class WelcomeProps {
  /** @example "Friend" */
  public string Name { get; set; } = null!;

  /** @example 3 */
  public int Count { get; set; }

  public bool Subscribed { get; set; } = false;
  public string Label { get; set; } = "a;b";
  public string Arrow => "computed";
  public int? OptionalCount { get; set; }
  public string First = "one", Second = "two";
}

public class Welcome {
  public static string Render(WelcomeProps props) { return ""; }
}`
    )

    expect(await extractCsharpParams(file)).toEqual({
      name: { type: "string", example: "Friend" },
      count: { type: "number", example: 3 },
      subscribed: { type: "boolean", default: false },
      label: { type: "string", default: "a;b" },
      optionalCount: { type: "number", optional: true },
      first: { type: "string", default: "one" },
      second: { type: "string", default: "two" },
    })
  })
})

describe("Dart param extraction", () => {
  test("reads nullable field types, examples, and constructor defaults with commas", async () => {
    const dir = tempDir()
    const file = write(
      dir,
      "welcome.dart",
      `class Props {
  /// @example "Friend"
  final String name;

  /// @example 2
  final int? count;

  /// @example true
  final bool? flag;

  final String? note;

  const Props({
    required this.name,
    this.count,
    this.flag = false,
    this.note = "Hello, world",
  });
}

String render(Props props) { return ""; }`
    )

    expect(await extractDartParams(file)).toEqual({
      name: { type: "string", example: "Friend" },
      count: { type: "number", example: 2, optional: true },
      flag: { type: "boolean", example: true, default: false },
      note: { type: "string", default: "Hello, world" },
    })
  })
})

describe("Go param extraction", () => {
  test("uses json tag names, skips ignored fields, and reads default/example tags", async () => {
    const dir = tempDir()
    const file = write(
      dir,
      "welcome.go",
      `package emails

type WelcomeProps struct {
  Name       string \`json:"name" example:"Friend"\`
  Count      *int   \`json:"count" default:"3" example:"5"\`
  Subscribed bool   \`json:"subscribed" default:"false"\`
  Fallback   string \`json:",omitempty" example:"kept"\`
  Hidden     string \`json:"-"\`
}

func RenderWelcome(props WelcomeProps) (string, error) { return "", nil }
`
    )

    expect(await extractGoParams(file)).toEqual({
      name: { type: "string", example: "Friend" },
      count: { type: "number", example: 5, default: 3 },
      subscribed: { type: "boolean", default: false },
      fallback: { type: "string", example: "kept" },
    })
  })

  test("resolves the props type from the render function signature", async () => {
    const dir = tempDir()
    const file = write(
      dir,
      "welcome.go",
      `package main

type CustomProps struct {
  Name string \`json:"name" example:"Friend"\`
}

func RenderWelcome(props CustomProps) (string, error) { return "", nil }
`
    )

    expect(await extractGoParams(file)).toEqual({
      name: { type: "string", example: "Friend" },
    })
  })
})

describe("Python param extraction", () => {
  test("handles defaults, examples, quoted commas, and escaped trailing backslashes", async () => {
    const dir = tempDir()
    const file = write(
      dir,
      "welcome.py",
      `# emailfn: name @example "Friend"
# emailfn: subscribed @example True
def render(
    name: str,
    *,
    count: int = 3,
    subscribed: bool = False,
    note: str = "True story, not bool",
    path: str = "C:\\\\",
    tail: str = "end",
):
    return ""
`
    )

    expect(await extractPythonParams(file)).toEqual({
      name: { type: "string", example: "Friend" },
      count: { type: "number", default: 3 },
      subscribed: { type: "boolean", default: false, example: true },
      note: { type: "string", default: "True story, not bool" },
      path: { type: "string", default: "C:\\" },
      tail: { type: "string", default: "end" },
    })
  })

  test("returns an empty schema for the untyped props fallback", async () => {
    const dir = tempDir()
    const file = write(dir, "plain.py", `def render(props):\n    return ""\n`)
    expect(await extractPythonParams(file)).toEqual({})
  })
})

describe("Ruby param extraction", () => {
  test("infers types from defaults and examples on keyword arguments", async () => {
    const dir = tempDir()
    const file = write(
      dir,
      "welcome.rb",
      `# emailfn: name @example "Friend"
# emailfn: subscribed @example true
def render(name:, count: 3, ratio: 1.5, subscribed:, label: "Hi, there", flag: false)
  ""
end
`
    )

    expect(await extractRubyParams(file)).toEqual({
      name: { type: "string", example: "Friend" },
      count: { type: "number", default: 3 },
      ratio: { type: "number", default: 1.5 },
      subscribed: { type: "boolean", example: true },
      label: { type: "string", default: "Hi, there" },
      flag: { type: "boolean", default: false },
    })
  })

  test("returns an empty schema for the props fallback", async () => {
    const dir = tempDir()
    const file = write(dir, "plain.rb", `def render(props)\n  ""\nend\n`)
    expect(await extractRubyParams(file)).toEqual({})
  })
})

describe("PHP param extraction", () => {
  test("handles nullable types, case-insensitive bool literals, and preserves string contents", async () => {
    const dir = tempDir()
    const file = write(
      dir,
      "welcome.php",
      `<?php
# emailfn: name @example "Friend"
# emailfn: subscribed @example TRUE
function render(string $name, int $count = 3, bool $subscribed = false, ?string $label = "True story") {
  return "";
}`
    )

    expect(await extractPhpParams(file)).toEqual({
      name: { type: "string", example: "Friend" },
      count: { type: "number", default: 3 },
      subscribed: { type: "boolean", default: false, example: true },
      label: { type: "string", default: "True story" },
    })
  })

  test("treats nullable PHP defaults of null as absent instead of the string 'null'", async () => {
    const dir = tempDir()
    const file = write(
      dir,
      "nullable.php",
      `<?php
# emailfn: note @example null
function render(string $name, ?string $label = null, ?string $note = NULL) {
  return "";
}`
    )

    expect(await extractPhpParams(file)).toEqual({
      name: { type: "string" },
      label: { type: "string", optional: true },
      note: { type: "string", optional: true },
    })
  })

  test("returns an empty schema for the props fallback", async () => {
    const dir = tempDir()
    const file = write(dir, "plain.php", `<?php\nfunction render($props) { return ""; }`)
    expect(await extractPhpParams(file)).toEqual({})
  })
})

describe("Rust param extraction", () => {
  test("reads doc tags through serde attributes and maps primitive types", async () => {
    const dir = tempDir()
    const file = write(
      dir,
      "welcome.rs",
      `pub struct Props {
    /// @example "Friend"
    #[serde(rename = "name")]
    pub name: String,

    /// @default false
    #[serde(default)]
    pub subscribed: bool,

    /** @example 3 */
    pub count: i32,
}

pub fn render(props: Props) -> String { String::new() }
`
    )

    expect(await extractRustParams(file)).toEqual({
      name: { type: "string", example: "Friend" },
      subscribed: { type: "boolean", default: false },
      count: { type: "number", example: 3 },
    })
  })
})

describe("AST helpers", () => {
  test("splits top-level values while respecting quotes, escapes, and nesting", () => {
    expect(
      splitTopLevel(`name: str, note: str = "a, b", path: str = "C:\\\\", call: f(1, 2)`)
    ).toEqual([`name: str`, ` note: str = "a, b"`, ` path: str = "C:\\\\"`, ` call: f(1, 2)`])
    expect(splitTopLevel(`a = "say \\"hi\\", ok", b = 'x, y'`)).toEqual([
      `a = "say \\"hi\\", ok"`,
      ` b = 'x, y'`,
    ])
  })
})

describe("generated harness runner", () => {
  test("finds the response after debug output and rejects anything else", () => {
    expect(parseHarnessOutput('debug\n{"html":"<p>{\\"html\\":1}</p>"}\n').html).toBe(
      '<p>{"html":1}</p>'
    )
    expect(() => parseHarnessOutput("<p>raw</p>")).toThrow(/must return an HTML string/)
    expect(() => parseHarnessOutput('{"html":null}')).toThrow(/must return an HTML string/)
  })

  test("names the missing toolchain", async () => {
    await expect(runHarness({ command: ["emailfn-no-such-tool"] })).rejects.toThrow(
      /"emailfn-no-such-tool" was not found on your PATH/
    )
  })

  test("stops renders that never finish", async () => {
    await expect(
      runHarness({ command: ["bun", "-e", "while (true) {}"], timeoutMs: 300 })
    ).rejects.toThrow(/stopped after 0.3s/)
  })

  test("a failed queued render rejects once and does not block or crash later renders", async () => {
    const dir = tempDir()
    write(dir, "t.go", "func RenderT() {}")
    let fail = true
    const adapter = createGeneratedHarnessAdapter({
      language: "go",
      extensions: [".go"],
      extractParams: () => ({}),
      serializeRenders: true,
      buildHarness: () => {
        if (fail) throw new Error("does not compile")
        return { command: ["bun", "-e", `console.log('{"html":"ok"}')`] }
      },
    })
    const unhandled: unknown[] = []
    const onUnhandled = (reason: unknown) => unhandled.push(reason)
    process.on("unhandledRejection", onUnhandled)
    await expect(adapter.render(dir, "t", {})).rejects.toThrow("does not compile")
    fail = false
    expect((await adapter.render(dir, "t", {})).html).toBe("ok")
    await Bun.sleep(10)
    process.off("unhandledRejection", onUnhandled)
    expect(unhandled).toEqual([])
  })

  test("always runs cleanup, even when the harness command cannot be spawned", async () => {
    let cleaned = false
    await expect(
      runHarness({
        command: ["emailfn-command-that-does-not-exist-xyz"],
        cleanup: () => {
          cleaned = true
        },
      })
    ).rejects.toThrow()
    expect(cleaned).toBe(true)
  })
})

describe("adapter registry", () => {
  test("resolves known adapters and rejects unknown names", () => {
    expect(getAdapter("python")).toBe(getAdapter("python"))
    expect(() => getAdapter("cobol")).toThrow(/Unknown adapter/)
  })
})
