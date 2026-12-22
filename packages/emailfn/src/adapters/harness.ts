import { randomUUID } from "node:crypto"
import { existsSync, mkdirSync, readFileSync, rmSync, writeFileSync } from "node:fs"
import { basename, dirname, extname, join, relative, resolve, sep } from "node:path"
import { fileURLToPath } from "node:url"
import type { ParamsSchema, RenderResult } from "../types"

export type HarnessLanguage = "rust" | "dart" | "go" | "ruby" | "python" | "java" | "csharp" | "php"

export type HarnessSpec = {
  language: HarnessLanguage
  extensions: string[]
  extractParams?: (filePath: string) => ParamsSchema | Promise<ParamsSchema>
  serializeRenders?: boolean
  buildHarness(
    dir: string,
    filename: string,
    params: Record<string, unknown>
  ): HarnessCommand | Promise<HarnessCommand>
}

function ensureHarnessGitignore(dir: string) {
  const path = join(dir, ".gitignore")
  const entry = ".emailfn/"

  if (!existsSync(path)) {
    writeFileSync(path, `${entry}\n`)
    return
  }

  const current = readFileSync(path, "utf8")
  if (current.split(/\r?\n/).some((line) => line.trim() === entry)) return

  const prefix = current.endsWith("\n") || current.length === 0 ? current : `${current}\n`
  writeFileSync(path, `${prefix}${entry}\n`)
}

type HarnessCommand = {
  command: string[]
  cwd?: string
  stdin?: string
  cleanup?: () => void
}

export function templateNameFromPath(filePath: string) {
  return basename(filePath, extname(filePath))
}

export function safeModuleName(name: string) {
  const safe = name.replace(/[^a-zA-Z0-9_]/g, "_")
  return /^[a-zA-Z_]/.test(safe) ? safe : `_${safe}`
}

export function pascalCase(name: string) {
  return name
    .replace(/[^a-zA-Z0-9]+/g, " ")
    .trim()
    .split(/\s+/)
    .filter(Boolean)
    .map((part) => part.charAt(0).toUpperCase() + part.slice(1))
    .join("")
}

export function writeHarness(
  dir: string,
  language: HarnessLanguage,
  filename: string,
  content: string
) {
  ensureHarnessGitignore(dir)
  const harnessDir = join(dir, ".emailfn", language)
  const path = join(harnessDir, filename)
  mkdirSync(dirname(path), { recursive: true })
  writeFileSync(path, content)
  return path
}

export function resetHarnessDir(dir: string, language: HarnessLanguage, child = "run") {
  ensureHarnessGitignore(dir)
  const path = join(dir, ".emailfn", language, child)
  rmSync(path, { recursive: true, force: true })
  mkdirSync(path, { recursive: true })
  return path
}

export function ensureHarnessDir(dir: string, language: HarnessLanguage, child = "run") {
  ensureHarnessGitignore(dir)
  const path = join(dir, ".emailfn", language, child)
  mkdirSync(path, { recursive: true })
  return path
}

export function createHarnessRunDir(dir: string, language: HarnessLanguage, prefix = "run") {
  ensureHarnessGitignore(dir)
  const path = join(dir, ".emailfn", language, `${prefix}-${randomUUID()}`)
  mkdirSync(path, { recursive: true })
  return path
}

export function cleanupDir(path: string) {
  rmSync(path, { recursive: true, force: true })
}

export function jsString(value: unknown) {
  return JSON.stringify(value)
}

export function posixRelative(fromDir: string, toPath: string) {
  const rel = relative(fromDir, toPath).split(sep).join("/")
  return rel.startsWith(".") ? rel : `./${rel}`
}

export function absolutePath(path: string) {
  return resolve(path).split(sep).join("/")
}

export async function runHarness(command: HarnessCommand): Promise<RenderResult> {
  let stdout = ""
  let stderr = ""
  let exitCode = 0

  try {
    const proc = Bun.spawn(command.command, {
      cwd: command.cwd,
      stdin: command.stdin === undefined ? "ignore" : "pipe",
      stdout: "pipe",
      stderr: "pipe",
    })

    if (command.stdin !== undefined) {
      proc.stdin?.write(command.stdin)
      proc.stdin?.end()
    }

    ;[stdout, stderr, exitCode] = await Promise.all([
      new Response(proc.stdout).text(),
      new Response(proc.stderr).text(),
      proc.exited,
    ])
  } finally {
    // Always clean up temporary harness dirs, even when the command cannot be spawned.
    command.cleanup?.()
  }

  if (exitCode !== 0) {
    throw new Error(
      stderr.trim() || stdout.trim() || `${command.command[0]} exited with ${exitCode}`
    )
  }

  const raw = stdout.trim()
  if (!raw) return { html: "" }

  try {
    const parsed = JSON.parse(raw) as { html?: unknown; error?: unknown; contentType?: unknown }
    if (parsed.error) throw new Error(String(parsed.error))
    if (typeof parsed.html !== "string") {
      throw new Error(`Renderer response must include a string html field. Got: ${raw}`)
    }
    return {
      html: parsed.html,
      contentType: typeof parsed.contentType === "string" ? parsed.contentType : undefined,
    }
  } catch (error) {
    if (error instanceof Error && error.message.startsWith("Renderer response")) throw error
    return { html: raw }
  }
}

export function cliDirname(importMetaUrl: string) {
  return dirname(fileURLToPath(importMetaUrl))
}
