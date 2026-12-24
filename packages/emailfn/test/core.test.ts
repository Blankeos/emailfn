import { afterAll, beforeAll, describe, expect, test } from "bun:test"
import { existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs"
import { tmpdir } from "node:os"
import { join } from "node:path"
import { adapters, getAdapter } from "../src/adapters/index"
import { tsAdapter } from "../src/adapters/ts/index"
import { extractParams } from "../src/adapters/ts/params"
import { findEmailFile, getEmailFiles } from "../src/core/fileTree"
import { loadModule } from "../src/core/moduleCache"
import { parseQueryParamValue } from "../src/core/params"
import {
  findTemplatePath,
  getParamsWithDefaults,
  initialParamValues,
  listTemplateKeys,
  resolveTemplate,
} from "../src/core/runner"
import { serveEmbedded, serveStatic } from "../src/core/staticServe"
import {
  createTemplateFromStarter,
  TemplateCreateError,
  templateStarters,
  validateTemplateName,
} from "../src/core/templates"
import { isIgnoredWatchPath } from "../src/core/watch"
import { type RunningServer, startServer } from "../src/server"
import type { AdapterName } from "../src/types"

const createdDirs: string[] = []

function tempDir(prefix = "emailfn-test-") {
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

describe("template tree and resolution", () => {
  const dir = tempDir()
  write(dir, "welcome.ts", `export default function () { return "root" }`)
  write(dir, "marketing/welcome.ts", `export default function () { return "marketing" }`)
  write(dir, "marketing/loyalcustomer.ts", `export default function () { return "loyal" }`)
  write(dir, "_footer.ts", `export default function () { return "partial" }`)
  write(dir, "_partials/snippet.ts", `export default function () { return "partial" }`)
  write(dir, "readme.md", "# not a template")

  test("returns nested, sorted paths", () => {
    const tree = getEmailFiles(dir, [".ts"])
    expect(tree.map((node) => [node.type, node.path])).toEqual([
      ["folder", "/marketing"],
      ["file", "/welcome"],
    ])
    expect(tree[0].children?.map((node) => node.path)).toEqual([
      "/marketing/loyalcustomer",
      "/marketing/welcome",
    ])
  })

  test("resolves canonical nested keys and flat root keys", () => {
    expect(findEmailFile(dir, "marketing/welcome", [".ts"])).toBe(join(dir, "marketing/welcome.ts"))
    expect(findEmailFile(dir, "/marketing/loyalcustomer.ts", [".ts"])).toBe(
      join(dir, "marketing/loyalcustomer.ts")
    )
    expect(findEmailFile(dir, "welcome", [".ts"])).toBe(join(dir, "welcome.ts"))
    expect(findEmailFile(dir, "marketing/missing", [".ts"])).toBeNull()
    expect(findEmailFile(dir, "_footer", [".ts"])).toBeNull()
    expect(findEmailFile(dir, "_partials/snippet", [".ts"])).toBeNull()
  })

  test("hides dotfiles and underscore-prefixed partials from the tree", () => {
    const tree = getEmailFiles(dir, [".ts"])
    expect(tree.some((node) => node.name === "_footer" || node.name === "_partials")).toBe(false)
  })

  test("never escapes the template directory", () => {
    expect(findEmailFile(dir, "../welcome", [".ts"])).toBeNull()
    expect(findEmailFile(dir, "/etc/passwd", [".ts"])).toBeNull()
    expect(findEmailFile(dir, "marketing/../../welcome", [".ts"])).toBeNull()
    expect(findEmailFile(dir, "", [".ts"])).toBeNull()
  })
})

describe("shared template runner helpers", () => {
  const dir = tempDir()
  write(dir, "welcome.ts", `export default function () { return "root" }`)
  write(
    dir,
    "marketing/loyal.ts",
    `export type LoyalProps = {
  /** @example "Ada" */
  name: string
  /** @default 3 */
  credits: number
}
export default function () { return "" }`
  )
  write(dir, "_footer.ts", `export default function () { return "partial" }`)
  write(dir, ".hidden/skip.ts", `export default function () { return "hidden" }`)

  test("lists canonical keys and resolves template paths through the adapter", async () => {
    const adapter = tsAdapter
    expect(listTemplateKeys(dir, adapter)).toEqual(["marketing/loyal", "welcome"])
    expect(findTemplatePath(dir, adapter, "marketing/loyal")).toBe(join(dir, "marketing/loyal.ts"))
    expect(findTemplatePath(dir, adapter, "marketing/missing")).toBeNull()
    expect(resolveTemplate(dir, adapter, "/marketing/loyal.ts")).toEqual({
      key: "marketing/loyal.ts",
      path: join(dir, "marketing/loyal.ts"),
    })
    expect(resolveTemplate(dir, adapter, "../escape")).toBeNull()
  })

  test("merges defaults and seeds viewer-style initial params", async () => {
    const path = join(dir, "marketing/loyal.ts")
    const schema = await tsAdapter.extractParams?.(path)
    expect(initialParamValues(schema ?? {})).toEqual({ name: "Ada", credits: 3 })
    expect(await getParamsWithDefaults(dir, tsAdapter, "marketing/loyal", {})).toEqual({
      credits: 3,
    })
    expect(
      await getParamsWithDefaults(dir, tsAdapter, "marketing/loyal", { name: "Grace" })
    ).toEqual({ name: "Grace", credits: 3 })
    expect(await getParamsWithDefaults(dir, tsAdapter, "missing", { a: 1 })).toEqual({ a: 1 })
  })

  test("starts a list with one item built from its fields", async () => {
    const path = write(
      dir,
      "_lists.ts",
      `type Item = {
  /** @example "Beans" */
  name: string
  size: "s" | "m"
  price: number
  note?: string
}
type P = {
  items: Item[]
  tags: string[]
  extra?: Item[]
  /** @example [] */
  none: Item[]
}
export default function (p: P) { return "" }`
    )
    expect(initialParamValues((await tsAdapter.extractParams?.(path)) ?? {})).toEqual({
      items: [{ name: "Beans", size: "s", price: 0 }],
      tags: [""],
      none: [],
    })
  })

  test("parses legacy query values into typed params", () => {
    expect(parseQueryParamValue("")).toBe("")
    expect(parseQueryParamValue("true")).toBe(true)
    expect(parseQueryParamValue("false")).toBe(false)
    expect(parseQueryParamValue("42")).toBe(42)
    expect(parseQueryParamValue("-1.5")).toBe(-1.5)
    expect(parseQueryParamValue('{"a":1}')).toEqual({ a: 1 })
    expect(parseQueryParamValue("[1,2]")).toEqual([1, 2])
    expect(parseQueryParamValue("{bad")).toBe("{bad")
    expect(parseQueryParamValue("hello")).toBe("hello")
  })
})

describe("TypeScript param extraction", () => {
  test("reads descriptions, examples, defaults and optional fields", () => {
    const dir = tempDir()
    const file = write(
      dir,
      "welcome.ts",
      `export interface IgnoredProps { nope: string }

export type WelcomeProps = {
  /**
   * The recipient's first name.
   * @example "Carlo"
   */
  firstName: string
  /**
   * How many credits to show.
   * @default 3
   */
  credits: number
  /** @default true */
  enabled: boolean
  /** Optional note shown in the footer. */
  note?: string
}

export default function welcome() { return "" }
`
    )

    expect(extractParams(file)).toEqual({
      firstName: { type: "string", example: "Carlo", description: "The recipient's first name." },
      credits: {
        type: "number",
        default: 3,
        description: "How many credits to show.",
      },
      enabled: { type: "boolean", default: true },
      note: { type: "string", description: "Optional note shown in the footer.", optional: true },
    })
  })
})

describe("template starters", () => {
  test("validates names", () => {
    expect(validateTemplateName("marketing/launch_2")).toBe("marketing/launch_2")
    expect(validateTemplateName("welcome.ts")).toBe("welcome")
    expect(() => validateTemplateName("")).toThrow(TemplateCreateError)
    expect(() => validateTemplateName("../evil")).toThrow(TemplateCreateError)
    expect(() => validateTemplateName("hello world")).toThrow(TemplateCreateError)
    expect(() => validateTemplateName("a//b")).toThrow(TemplateCreateError)
  })

  test("every starter produces a renderable template with schema", async () => {
    const dir = tempDir()
    const adapter = getAdapter("ts")

    for (const starter of templateStarters) {
      const created = createTemplateFromStarter(
        dir,
        `starters/${starter.id}`,
        starter.id,
        tsAdapter
      )
      const schema = await adapter.extractParams?.(created.path)
      expect(Object.keys(schema ?? {}).length).toBeGreaterThan(0)

      const result = await adapter.render(dir, created.template, {})
      expect(result.html).toContain("<html")
    }

    const welcome = await adapter.render(dir, "starters/welcome", { firstName: "Ada" })
    expect(welcome.html).toContain("Welcome aboard, Ada")
    const otp = await adapter.render(dir, "starters/otp", { code: "998877" })
    expect(otp.html).toContain("998877")
  })

  test("refuses to overwrite existing templates", () => {
    const dir = tempDir()
    createTemplateFromStarter(dir, "welcome", "blank", tsAdapter)
    expect(() => createTemplateFromStarter(dir, "welcome", "welcome", tsAdapter)).toThrow(
      /already exists/
    )
    expect(readFileSync(join(dir, "welcome.ts"), "utf8")).toContain("HelloEmailProps")
  })
})

describe("language starters", () => {
  for (const name of Object.keys(adapters) as AdapterName[]) {
    test(`${name} starter is a template with the documented params`, async () => {
      const dir = tempDir()
      const adapter = getAdapter(name)
      const { path } = createTemplateFromStarter(dir, "marketing/order-shipped", "welcome", adapter)
      expect(listTemplateKeys(dir, adapter)).toEqual(["marketing/order-shipped"])

      const schema = Object.values((await adapter.extractParams?.(path)) ?? {})
      expect(schema).toHaveLength(2)
      expect(schema[0]).toMatchObject({ type: "string", example: "Ada" })
      expect(schema[1]).toMatchObject({ type: "string", default: "https://example.com" })
    })
  }

  test("rejects names that cannot become a class", () => {
    expect(() =>
      createTemplateFromStarter(tempDir(), "2fa", "welcome", getAdapter("java"))
    ).toThrow("Start the file name with a letter")
  })
})

describe("embedded viewer", () => {
  const files = {
    "index.html": Buffer.from("<html>").toString("base64"),
    "assets/a.js": Buffer.from("1").toString("base64"),
  }

  test("serves files, falls back to the shell for routes, and 404s missing assets", async () => {
    expect(await serveEmbedded(files, "/")?.text()).toBe("<html>")
    expect(await serveEmbedded(files, "/some/route")?.text()).toBe("<html>")
    expect(serveEmbedded(files, "/assets/a.js")?.headers.get("content-type")).toContain(
      "javascript"
    )
    expect(serveEmbedded(files, "/assets/b.js")).toBeNull()
    expect(serveEmbedded(files, "/constructor.js")).toBeNull()
  })
})

describe("static viewer serving", () => {
  const workspace = tempDir("emailfn-static-")
  const dist = join(workspace, "dist")
  write(workspace, "secret.txt", "TOP SECRET")
  write(dist, "index.html", "<!doctype html><div id=app>viewer</div>")
  write(dist, "assets/app.js", "console.log('viewer')")
  write(dist, "assets/hello world.txt", "spaced")
  write(dist, "styles.css", "body{}")
  write(dist, "logo.svg", "<svg></svg>")
  write(dist, "data.json", "{}")

  test("serves the SPA shell at / and for extensionless routes", async () => {
    const root = serveStatic(dist, "/")
    expect(root?.status).toBe(200)
    expect(root?.headers.get("content-type")).toContain("text/html")
    expect(root?.headers.get("cache-control")).toBe("no-store")
    expect(await root?.text()).toContain("viewer")

    const route = serveStatic(dist, "/settings/profile")
    expect(route?.status).toBe(200)
    expect(await route?.text()).toContain("viewer")

    const explicit = serveStatic(dist, "/index.html")
    expect(await explicit?.text()).toContain("viewer")
  })

  test("serves static assets with cacheable content types", async () => {
    const js = serveStatic(dist, "/assets/app.js")
    expect(js?.status).toBe(200)
    expect(js?.headers.get("content-type")).toContain("application/javascript")
    expect(js?.headers.get("cache-control")).toBe("public, max-age=3600")
    expect(await js?.text()).toContain("console.log")

    expect(serveStatic(dist, "/styles.css")?.headers.get("content-type")).toContain("text/css")
    expect(serveStatic(dist, "/logo.svg")?.headers.get("content-type")).toBe("image/svg+xml")
    expect(serveStatic(dist, "/data.json")?.headers.get("content-type")).toContain(
      "application/json"
    )
    expect(await serveStatic(dist, "/assets/hello%20world.txt")?.text()).toBe("spaced")
  })

  test("returns null so missing assets produce a 404", () => {
    expect(serveStatic(dist, "/assets/missing.js")).toBeNull()
    expect(serveStatic(dist, "/missing.css")).toBeNull()
    expect(serveStatic(dist, "/assets/missing.png")).toBeNull()
    const emptyDist = join(workspace, "empty")
    mkdirSync(emptyDist, { recursive: true })
    expect(serveStatic(emptyDist, "/")).toBeNull()
    expect(serveStatic(emptyDist, "/route")).toBeNull()
  })

  test("blocks traversal, encoded traversal, backslashes and malformed paths", async () => {
    const attacks = [
      "/../secret.txt",
      "/assets/../../secret.txt",
      "/..%2Fsecret.txt",
      "/%2e%2e/secret.txt",
      "/%2E%2E%2Fsecret.txt",
      "/..\\secret.txt",
      "/%00",
      "/%E0%A4%A",
    ]

    for (const attack of attacks) {
      expect(serveStatic(dist, attack)).toBeNull()
    }

    // Absolute filesystem paths are resolved inside the dist root, never served directly.
    const absolute = serveStatic(dist, "/etc/passwd")
    const absoluteText = absolute ? await absolute.text() : ""
    expect(absoluteText).not.toContain("root:")
    expect(absoluteText).toContain("viewer")
  })
})

describe("watch path filtering", () => {
  const root = tempDir("emailfn-watch-")

  test("ignores dotfiles and dot directories but not templates or partials", () => {
    expect(isIgnoredWatchPath(root, join(root, ".emailfn/go/run/main.go"))).toBe(true)
    expect(isIgnoredWatchPath(root, join(root, ".git/index"))).toBe(true)
    expect(isIgnoredWatchPath(root, join(root, ".hidden/template.ts"))).toBe(true)
    expect(isIgnoredWatchPath(root, join(root, ".env"))).toBe(true)
    expect(isIgnoredWatchPath(root, join(root, "_partial.ts"))).toBe(false)
    expect(isIgnoredWatchPath(root, join(root, "marketing/welcome.ts"))).toBe(false)
    expect(isIgnoredWatchPath(root, root)).toBe(false)
  })
})

describe("module cache", () => {
  test("picks up edits in local helper imports", async () => {
    const dir = tempDir()
    write(dir, "helper.ts", `export const greeting = "v1"`)
    const entry = write(
      dir,
      "welcome.ts",
      `import { greeting } from "./helper"
export default function () { return greeting }`
    )

    expect((await loadModule(entry)).default()).toBe("v1")
    write(dir, "helper.ts", `export const greeting = "v2"`)
    expect((await loadModule(entry)).default()).toBe("v2")
  })

  test("reports compile errors with a useful message", async () => {
    const dir = tempDir()
    const entry = write(dir, "broken.ts", `export default function () { return `)
    await expect(loadModule(entry)).rejects.toThrow(/broken\.ts|Unexpected|Expected/i)
  })
})

describe("HTTP server", () => {
  let dir: string
  let running: RunningServer
  let base: string

  beforeAll(async () => {
    dir = tempDir("emailfn-server-")
    write(
      dir,
      "marketing/welcome.ts",
      `export type WelcomeProps = {
  /** @example "Carlo" */
  firstName: string
  /** @default "https://example.com" */
  actionUrl: string
}

export default function (params: WelcomeProps) {
  return \`<h1>Hello \${params.firstName} (\${typeof params.firstName})</h1><a href="\${params.actionUrl}">Go</a>\`
}`
    )
    write(
      dir,
      "typed.ts",
      `export type TypedProps = { value: string }
export default function (params: TypedProps) { return \`<p>\${typeof params.value}:\${params.value}</p>\` }`
    )

    running = await startServer(dir, 0, tsAdapter)
    base = `http://127.0.0.1:${running.port}`
  })

  afterAll(async () => {
    await running.stop()
  })

  test("lists nested templates and exposes info", async () => {
    const templates = await (await fetch(`${base}/api/templates`)).json()
    expect(templates[0].children[0].path).toBe("/marketing/welcome")

    const info = await (await fetch(`${base}/api/info`)).json()
    expect(info.adapter).toBe("ts")
    expect(info.canCreateTemplates).toBe(true)
  })

  test("POST /api/render preserves string types", async () => {
    const response = await fetch(`${base}/api/render`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        template: "marketing/welcome",
        params: { firstName: "123", actionUrl: "https://example.com/join" },
      }),
    })
    const data = await response.json()
    expect(response.status).toBe(200)
    expect(data.html).toContain("Hello 123 (string)")
    expect(data.html).toContain("https://example.com/join")
  })

  test("POST /api/render applies defaults", async () => {
    const response = await fetch(`${base}/api/render`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ template: "/marketing/welcome.ts", params: { firstName: "Ada" } }),
    })
    const data = await response.json()
    expect(data.html).toContain('href="https://example.com"')
  })

  test("GET /api/render keeps legacy typed query values", async () => {
    const response = await fetch(`${base}/api/render?template=typed&value=123`)
    const data = await response.json()
    expect(data.html).toContain("number:123")
  })

  test("returns subject and text, and their errors next to the HTML", async () => {
    write(
      dir,
      "parts.ts",
      `type P = { items: { name: string }[] }
export const subject = (p: P) => p.items[0].name + " is ready"
export const text = (p: P) => p.items.map((item) => item.name).join(", ")
export default (p: P) => "<p>" + p.items.length + "</p>"`
    )
    const post = async (path: string, params: unknown) => {
      const response = await fetch(`${base}${path}`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ template: "parts", params }),
      })
      return response.json()
    }
    expect(await post("/api/render", { items: [{ name: "Mug" }, { name: "Beans" }] })).toEqual({
      html: "<p>2</p>",
      contentType: "text/html",
      subject: "Mug is ready",
      text: "Mug, Beans",
    })

    const empty = await post("/api/render", { items: [] })
    expect(empty).toMatchObject({ html: "<p>0</p>", text: "" })
    expect(empty.errors.subject).toContain("parts.ts")
    // Stops before any mail service is contacted.
    expect((await post("/api/send-test", { items: [] })).error).toContain("parts.ts")
  })

  test("returns 404 for unknown templates", async () => {
    const render = await fetch(`${base}/api/render`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ template: "nope", params: {} }),
    })
    expect(render.status).toBe(404)
    expect((await render.json()).error).toContain("not found")

    const params = await fetch(`${base}/api/params?template=marketing/nope`)
    expect(params.status).toBe(404)
  })

  test("returns param schema with descriptions and defaults", async () => {
    const schema = await (await fetch(`${base}/api/params?template=marketing/welcome`)).json()
    expect(schema).toEqual({
      firstName: { type: "string", example: "Carlo" },
      actionUrl: { type: "string", default: "https://example.com" },
    })
  })

  test("serves legacy /emails routes for nested templates", async () => {
    const response = await fetch(`${base}/emails/marketing/welcome?firstName=Ada`)
    const html = await response.text()
    expect(response.status).toBe(200)
    expect(html).toContain("Hello Ada (string)")
  })

  test("creates templates from starters and rejects bad input", async () => {
    const create = (body: unknown) =>
      fetch(`${base}/api/create`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(body),
      })

    const ok = await create({ name: "campaigns/launch", starter: "welcome" })
    expect(ok.status).toBe(201)
    expect(await ok.json()).toEqual({ template: "campaigns/launch" })
    expect(readFileSync(join(dir, "campaigns/launch.ts"), "utf8")).toContain("WelcomeEmailProps")

    const duplicate = await create({ name: "campaigns/launch", starter: "blank" })
    expect(duplicate.status).toBe(409)

    const bad = await create({ name: "../escape", starter: "blank" })
    expect(bad.status).toBe(400)

    const badStarter = await create({ name: "fine", starter: "nope" })
    expect(badStarter.status).toBe(400)
  })

  test("broadcasts reload over WebSocket when template files change", async () => {
    const socket = new WebSocket(`${base.replace("http", "ws")}/`)
    try {
      await new Promise<void>((resolve, reject) => {
        socket.onopen = () => resolve()
        socket.onerror = () => reject(new Error("WebSocket failed to open"))
      })

      const reload = new Promise<string>((resolve, reject) => {
        const timer = setTimeout(() => reject(new Error("Timed out waiting for reload")), 3000)
        socket.onmessage = (event) => {
          if (event.data !== "reload") return
          clearTimeout(timer)
          resolve(String(event.data))
        }
      })

      write(dir, "hmr.ts", `export default function () { return "<p>v1</p>" }`)
      expect(await reload).toBe("reload")
    } finally {
      socket.close()
    }
  })

  test("reloads when a helper imported from outside the template folder changes", async () => {
    const outside = tempDir()
    const helper = write(outside, "brand.ts", `export const brand = "one"`)
    write(dir, "outside.ts", `import { brand } from "${helper}"\nexport default () => brand`)
    const render = async () =>
      (await fetch(`${base}/api/render?template=outside`).then((res) => res.json())).html
    expect(await render()).toBe("one")
    await Bun.sleep(300)

    const socket = new WebSocket(`${base.replace("http", "ws")}/`)
    try {
      await new Promise((resolve) => {
        socket.onopen = resolve
      })
      const reloaded = new Promise((resolve, reject) => {
        const timer = setTimeout(() => reject(new Error("Timed out waiting for reload")), 3000)
        socket.onmessage = () => {
          clearTimeout(timer)
          resolve(true)
        }
      })
      writeFileSync(helper, `export const brand = "two"`)
      await reloaded
      expect(await render()).toBe("two")
    } finally {
      socket.close()
    }
  })

  test("rejects writes and sockets from other websites", async () => {
    const attack = await fetch(`${base}/api/create`, {
      method: "POST",
      headers: { Origin: "https://evil.example", "Content-Type": "text/plain" },
      body: JSON.stringify({ name: "planted", starter: "blank" }),
    })
    expect(attack.status).toBe(403)
    expect(existsSync(join(dir, "planted.ts"))).toBe(false)

    const upgrade = await fetch(base, {
      headers: { Origin: "null", Upgrade: "websocket", Connection: "Upgrade" },
    })
    expect(upgrade.status).toBe(403)

    const own = await fetch(`${base}/api/render`, {
      method: "POST",
      headers: { Origin: base, "Content-Type": "application/json" },
      body: JSON.stringify({ template: "outside" }),
    })
    expect(own.status).toBe(200)
  })

  test("render errors include the template line that threw", async () => {
    write(dir, "throws.ts", `export default (p: any) => {\n  return p.items.map(String)\n}`)
    const response = await fetch(`${base}/api/render?template=throws`)
    expect(response.status).toBe(500)
    expect((await response.json()).error).toMatch(/\n {2}at throws\.ts:2:\d+$/)
  })

  test("validates send-test input before contacting a mail service", async () => {
    const missing = await fetch(`${base}/api/send-test`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ template: "nope" }),
    })
    expect(missing.status).toBe(404)

    const badRecipient = await fetch(`${base}/api/send-test`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ template: "typed", to: "not-an-email", params: { value: "x" } }),
    })
    expect(badRecipient.status).toBe(400)
  })
})
