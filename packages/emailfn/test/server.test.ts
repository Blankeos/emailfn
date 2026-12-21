import { afterAll, beforeAll, describe, expect, test } from "bun:test"
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs"
import { tmpdir } from "node:os"
import { join } from "node:path"
import { tsAdapter } from "../src/adapters/ts"
import { parseCreateInput, parseSendTestInput } from "../src/core/payloads"
import { type RunningServer, startServer } from "../src/server"

const createdDirs: string[] = []

function tempDir(prefix = "emailfn-server-") {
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

function postJson(url: string, body: unknown, raw = false) {
  return fetch(url, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: raw ? (body as string) : JSON.stringify(body),
  })
}

describe("payload validation", () => {
  test("normalizes send-test input and rejects bad shapes", () => {
    expect(parseSendTestInput({ template: " typed " })).toEqual({
      ok: true,
      value: { template: "typed", to: "preview@example.com", subject: undefined, params: {} },
    })
    expect(
      parseSendTestInput({
        template: "typed",
        to: " person@example.com ",
        subject: " Hello ",
        params: { value: "x" },
      })
    ).toEqual({
      ok: true,
      value: {
        template: "typed",
        to: "person@example.com",
        subject: "Hello",
        params: { value: "x" },
      },
    })
    expect(parseSendTestInput({})).toEqual({ ok: false, error: "Missing template" })
    expect(parseSendTestInput({ template: 42 })).toEqual({ ok: false, error: "Missing template" })
    expect(parseSendTestInput({ template: "typed", to: 42 })).toEqual({
      ok: false,
      error: "Recipient email must be a string",
    })
    for (const bad of ["not-an-email", "a@b", "@example.com", "a b@example.com"]) {
      expect(parseSendTestInput({ template: "typed", to: bad })).toEqual({
        ok: false,
        error: "Enter a valid recipient email",
      })
    }
    expect(parseSendTestInput({ template: "typed", subject: 42 })).toEqual({
      ok: false,
      error: "Subject must be a string",
    })
    expect(parseSendTestInput({ template: "typed", params: [] })).toEqual({
      ok: false,
      error: "params must be an object",
    })
  })

  test("normalizes create input and rejects bad shapes", () => {
    expect(parseCreateInput({ name: "marketing/launch" })).toEqual({
      ok: true,
      value: { name: "marketing/launch", starter: "welcome" },
    })
    expect(parseCreateInput({ name: "launch", starter: "blank" })).toEqual({
      ok: true,
      value: { name: "launch", starter: "blank" },
    })
    expect(parseCreateInput({})).toEqual({ ok: false, error: "Missing template name" })
    expect(parseCreateInput({ name: 42 })).toEqual({ ok: false, error: "Missing template name" })
    expect(parseCreateInput({ name: "launch", starter: 7 })).toEqual({
      ok: false,
      error: "Starter must be a string",
    })
  })
})

describe("HTTP API hardening", () => {
  let dir: string
  let running: RunningServer
  let base: string
  const secret = "super-secret-token-123"

  beforeAll(async () => {
    dir = tempDir()
    write(
      dir,
      "typed.ts",
      `export type TypedProps = { value: string }
export default function (params: TypedProps) { return \`<p>\${typeof params.value}:\${params.value}</p>\` }`
    )
    write(
      dir,
      "marketing/welcome.ts",
      `export type WelcomeProps = {
  /** @example "Carlo" */
  firstName: string
}
export default function (params: WelcomeProps) { return \`<h1>Hello \${params.firstName}</h1>\` }`
    )
    write(dir, ".env", `EMAILFN_SECRET=${secret}\n`)
    process.env.EMAILFN_TEST_SECRET = secret

    running = await startServer(dir, 0, tsAdapter)
    base = `http://127.0.0.1:${running.port}`
  })

  afterAll(async () => {
    await running.stop()
    delete process.env.EMAILFN_TEST_SECRET
  })

  test("returns clean 400 JSON for malformed JSON bodies", async () => {
    for (const endpoint of ["/api/render", "/api/create", "/api/send-test"]) {
      const response = await postJson(`${base}${endpoint}`, "{not json", true)
      expect(response.status).toBe(400)
      expect(response.headers.get("content-type")).toContain("application/json")
      expect(await response.json()).toEqual({ error: "Invalid JSON body" })
    }
  })

  test("returns clean 400 JSON for non-object JSON bodies", async () => {
    for (const endpoint of ["/api/render", "/api/create", "/api/send-test"]) {
      for (const body of ["null", "[]", '"hello"', "42"]) {
        const response = await postJson(`${base}${endpoint}`, body, true)
        expect(response.status).toBe(400)
        expect(await response.json()).toEqual({ error: "Request body must be a JSON object" })
      }
    }
  })

  test("rejects wrong methods with 405 and an Allow header", async () => {
    const cases: Array<[string, string, string, string]> = [
      ["GET", "/api/create", "POST", "POST"],
      ["GET", "/api/send-test", "POST", "POST"],
      ["POST", "/api/info", "GET", "GET"],
      ["POST", "/api/templates", "GET", "GET"],
      ["POST", "/api/params?template=typed", "GET", "GET"],
      ["PUT", "/api/render", "GET, POST", "GET, POST"],
      ["DELETE", "/api/render", "GET, POST", "GET, POST"],
      ["PATCH", "/api/create", "POST", "POST"],
    ]

    for (const [method, path, allow] of cases) {
      const response = await fetch(`${base}${path}`, { method })
      expect(response.status).toBe(405)
      expect(response.headers.get("allow")).toBe(allow)
      expect(response.headers.get("content-type")).toContain("application/json")
      const data = await response.json()
      expect(data.error).toContain("not allowed")
    }
  })

  test("returns 404 JSON for unknown API routes instead of the viewer SPA", async () => {
    for (const path of ["/api/unknown", "/api/info/extra", "/api", "/api/render/nope"]) {
      const response = await fetch(`${base}${path}`)
      expect(response.status).toBe(404)
      expect(response.headers.get("content-type")).toContain("application/json")
      expect(await response.json()).toEqual({ error: "Not found" })
    }
  })

  test("validates send-test payloads before touching a mail service", async () => {
    const cases: Array<[unknown, number, string]> = [
      [{}, 400, "Missing template"],
      [{ template: 123 }, 400, "Missing template"],
      [{ template: "   " }, 400, "Missing template"],
      [{ template: "nope" }, 404, "not found"],
      [{ template: "typed", to: 42 }, 400, "Recipient email must be a string"],
      [{ template: "typed", to: "not-an-email" }, 400, "Enter a valid recipient email"],
      [{ template: "typed", to: "a@b" }, 400, "Enter a valid recipient email"],
      [{ template: "typed", subject: 42 }, 400, "Subject must be a string"],
      [{ template: "typed", params: [] }, 400, "params must be an object"],
      [{ template: "typed", params: "nope" }, 400, "params must be an object"],
    ]

    for (const [body, status, message] of cases) {
      const response = await postJson(`${base}/api/send-test`, body)
      expect(response.status).toBe(status)
      const data = await response.json()
      expect(data.error).toContain(message)
    }
  })

  test("validates create-template payloads", async () => {
    const cases: Array<[unknown, number, string]> = [
      [{}, 400, "Missing template name"],
      [{ name: 42 }, 400, "Missing template name"],
      [{ name: "   " }, 400, "Enter a template name"],
      [{ name: "../escape" }, 400, "Use letters, numbers, dashes or underscores"],
      [{ name: "hello world" }, 400, "Use letters, numbers, dashes or underscores"],
      [{ name: "valid-name", starter: 7 }, 400, "Starter must be a string"],
      [{ name: "valid-name", starter: "nope" }, 400, "Unknown starter"],
    ]

    for (const [body, status, message] of cases) {
      const response = await postJson(`${base}/api/create`, body)
      expect(response.status).toBe(status)
      const data = await response.json()
      expect(data.error).toContain(message)
    }

    const created = await postJson(`${base}/api/create`, { name: "campaigns/launch.ts" })
    expect(created.status).toBe(201)
    expect(await created.json()).toEqual({ template: "campaigns/launch" })

    const duplicate = await postJson(`${base}/api/create`, { name: "campaigns/launch" })
    expect(duplicate.status).toBe(409)
    expect((await duplicate.json()).code).toBe("TEMPLATE_EXISTS")
  })

  test("does not leak dotfiles or environment secrets through the API", async () => {
    const templates = await fetch(`${base}/api/templates`)
    const templatesText = await templates.text()
    expect(templatesText).not.toContain(".env")
    expect(templatesText).not.toContain(secret)

    const info = await fetch(`${base}/api/info`)
    const infoText = await info.text()
    expect(Object.keys(JSON.parse(infoText)).sort()).toEqual([
      "adapter",
      "canCreateTemplates",
      "extensions",
      "starters",
    ])
    expect(infoText).not.toContain(secret)
    const infoJson = JSON.parse(infoText)
    expect(infoJson).not.toHaveProperty("pass")
    expect(infoJson).not.toHaveProperty("auth")
    expect(infoJson).not.toHaveProperty("smtp")

    const legacy = await fetch(`${base}/emails/.env`)
    expect(legacy.status).toBe(404)
    const legacyText = await legacy.text()
    expect(legacyText).not.toContain(secret)

    const missing = await fetch(`${base}/emails/..%2F.env`)
    expect(missing.status).toBe(404)
    expect(await missing.text()).not.toContain(secret)
  })

  test("keeps malformed render params errors clean", async () => {
    const badParams = await postJson(`${base}/api/render`, {
      template: "typed",
      params: "nope",
    })
    expect(badParams.status).toBe(400)
    expect(await badParams.json()).toEqual({ error: "params must be an object" })

    const missingTemplate = await postJson(`${base}/api/render`, { template: 42 })
    expect(missingTemplate.status).toBe(400)
    expect(await missingTemplate.json()).toEqual({ error: "Missing template" })
  })

  test("ignores dot directories in the watcher while still broadcasting real edits", async () => {
    const socket = new WebSocket(`${base.replace("http", "ws")}/`)
    try {
      await new Promise<void>((resolve, reject) => {
        socket.onopen = () => resolve()
        socket.onerror = () => reject(new Error("WebSocket failed to open"))
      })

      const messages: string[] = []
      socket.onmessage = (event) => {
        messages.push(String(event.data))
      }

      // Let chokidar's late initial scan events and earlier test writes settle.
      await Bun.sleep(400)
      messages.length = 0

      write(dir, ".emailfn/go/run/main.go", "package main")
      write(dir, ".hidden/nope.ts", `export default function () { return "" }`)
      write(dir, ".dotfile", "ignored")
      await Bun.sleep(350)
      expect(messages).toEqual([])

      let resolveReload: (() => void) | undefined
      let timeout: ReturnType<typeof setTimeout> | undefined
      const reload = new Promise<void>((resolve, reject) => {
        timeout = setTimeout(() => reject(new Error("Timed out waiting for reload")), 3000)
        resolveReload = resolve
      })
      socket.onmessage = (event) => {
        const data = String(event.data)
        messages.push(data)
        if (data === "reload") resolveReload?.()
      }

      write(dir, "watcher-real.ts", `export default function () { return "<p>real</p>" }`)
      await reload
      clearTimeout(timeout)
      expect(messages).toContain("reload")
    } finally {
      socket.close()
    }
  })
})

describe("viewer static serving over HTTP", () => {
  let workspace: string
  let templatesDir: string
  let distDir: string
  let running: RunningServer
  let base: string

  beforeAll(async () => {
    workspace = tempDir("emailfn-viewer-")
    templatesDir = join(workspace, "emails")
    distDir = join(workspace, "dist")
    write(workspace, "secret.txt", "TOP SECRET")
    write(templatesDir, "welcome.ts", `export default function () { return "<p>ok</p>" }`)
    write(distDir, "index.html", "<!doctype html><div id=app>viewer shell</div>")
    write(distDir, "assets/app.js", "console.log('asset')")
    write(distDir, "assets/app.css", "body{}")

    running = await startServer(templatesDir, 0, tsAdapter, { viewerDistPath: distDir })
    base = `http://127.0.0.1:${running.port}`
  })

  afterAll(async () => {
    await running.stop()
  })

  test("serves the viewer shell, SPA fallback, and cacheable assets", async () => {
    const root = await fetch(`${base}/`)
    expect(root.status).toBe(200)
    expect(root.headers.get("content-type")).toContain("text/html")
    expect(await root.text()).toContain("viewer shell")

    const route = await fetch(`${base}/templates/some/route`)
    expect(route.status).toBe(200)
    expect(await route.text()).toContain("viewer shell")

    const asset = await fetch(`${base}/assets/app.js`)
    expect(asset.status).toBe(200)
    expect(asset.headers.get("content-type")).toContain("application/javascript")
    expect(asset.headers.get("cache-control")).toBe("public, max-age=3600")
    expect(await asset.text()).toContain("console.log")

    const css = await fetch(`${base}/assets/app.css`)
    expect(css.headers.get("content-type")).toContain("text/css")
  })

  test("returns 404 for missing assets and never serves files outside dist", async () => {
    const missing = await fetch(`${base}/assets/missing.js`)
    expect(missing.status).toBe(404)
    expect(await missing.text()).not.toContain("viewer shell")

    for (const path of [
      "/secret.txt",
      "/..%2Fsecret.txt",
      "/assets/..%2F..%2Fsecret.txt",
      "/%2e%2e/secret.txt",
      "/assets/%2e%2e/%2e%2e/secret.txt",
    ]) {
      const response = await fetch(`${base}${path}`)
      expect(response.status).toBe(404)
      expect(await response.text()).not.toContain("TOP SECRET")
    }
  })
})
