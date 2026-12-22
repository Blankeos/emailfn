import { afterAll, describe, expect, test } from "bun:test"
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs"
import { tmpdir } from "node:os"
import { join } from "node:path"
import { extractCsharpParams } from "../src/adapters/csharp/params"
import { extractDartParams } from "../src/adapters/dart/params"
import { extractGoParams } from "../src/adapters/go/params"
import { runHarness } from "../src/adapters/harness"
import { getAdapter } from "../src/adapters/index"
import { extractJavaParams } from "../src/adapters/java/params"
import { extractPhpParams } from "../src/adapters/php/params"
import { extractPythonParams } from "../src/adapters/python/params"
import { extractRubyParams } from "../src/adapters/ruby/params"
import { extractRustParams } from "../src/adapters/rust/params"
import { tsAdapter } from "../src/adapters/ts/index"
import { extractParams } from "../src/adapters/ts/params"
import { splitTopLevel } from "../src/core/ast"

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
      kind: { type: "string", example: "card" },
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
      arrow: { type: "string" },
      optionalCount: { type: "number" },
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
      count: { type: "number", example: 2 },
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
      path: { type: "string", default: "C:\\\\" },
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
      label: { type: "string" },
      note: { type: "string" },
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
