import { existsSync, rmSync } from "node:fs"
import { join, resolve } from "node:path"
import { getAdapter } from "../packages/emailfn/src/adapters/index"
import type { AdapterName } from "../packages/emailfn/src/types"

type Fixture = {
  adapter: AdapterName
  command: string
  dir: string
  expected: string
}

const fixtures: Fixture[] = [
  {
    adapter: "ts",
    command: "bun",
    dir: "typescript-emails",
    expected: "<h1>Hello CARLO</h1><p>Count: 3</p><p>Subscribed: yes</p>",
  },
  {
    adapter: "rust",
    command: "cargo",
    dir: "rust-emails",
    expected: "<h1>Hello CARLO</h1><p>Count: 3</p><p>Subscribed: yes</p>",
  },
  {
    adapter: "dart",
    command: "dart",
    dir: "dart-emails",
    expected: "<h1>Hello CARLO</h1><p>Count: 3</p><p>Subscribed: yes</p>",
  },
  {
    adapter: "go",
    command: "go",
    dir: "go-emails",
    expected: "<h1>Hello CARLO</h1><p>Count: 3</p><p>Subscribed: yes</p>",
  },
  {
    adapter: "java",
    command: "javac",
    dir: "java-emails",
    expected: "<h1>Hello CARLO</h1><p>Count: 3</p><p>Subscribed: yes</p>",
  },
  {
    adapter: "csharp",
    command: "dotnet",
    dir: "csharp-emails",
    expected: "<h1>Hello CARLO</h1><p>Count: 3</p><p>Subscribed: yes</p>",
  },
  {
    adapter: "php",
    command: "php",
    dir: "php-emails",
    expected: "<h1>Hello CARLO</h1><p>Count: 3</p><p>Subscribed: yes</p>",
  },
  {
    adapter: "ruby",
    command: "ruby",
    dir: "ruby-emails",
    expected: "<h1>Hello CARLO</h1><p>Count: 3</p><p>Subscribed: yes</p>",
  },
  {
    adapter: "python",
    command: "python3",
    dir: "python-emails",
    expected: "<h1>Hello CARLO</h1><p>Count: 3</p><p>Subscribed: yes</p>",
  },
]

const checksDir = import.meta.dir

for (const fixture of fixtures) {
  if (!commandExists(fixture.command)) {
    console.log(`SKIP ${fixture.adapter}: ${fixture.command} not found`)
    continue
  }

  const dir = resolve(checksDir, fixture.dir)
  rmSync(join(dir, ".emailfn"), { recursive: true, force: true })

  const adapter = getAdapter(fixture.adapter)
  const result = await adapter.render(dir, "welcome", {
    name: " carlo ",
    count: 3,
    subscribed: true,
  })
  rmSync(join(dir, ".emailfn"), { recursive: true, force: true })

  if (result.html !== fixture.expected) {
    throw new Error(`${fixture.adapter}: expected ${fixture.expected}, got ${result.html}`)
  }

  console.log(`PASS ${fixture.adapter}`)
}

function commandExists(command: string) {
  const path = process.env.PATH ?? ""
  const extensions = process.platform === "win32" ? [".exe", ".cmd", ".bat", ""] : [""]
  return path
    .split(":")
    .some((dir) => extensions.some((ext) => existsSync(join(dir, command + ext))))
}
