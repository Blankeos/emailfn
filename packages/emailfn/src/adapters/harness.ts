import { createHash, randomUUID } from "node:crypto"
import { appendFileSync, existsSync, mkdirSync, readFileSync, rmSync, writeFileSync } from "node:fs"
import { basename, extname, join, relative, resolve, sep } from "node:path"
import type { ParamsSchema, RenderResult } from "../types"

export type HarnessLanguage =
  | "blood"
  | "rust"
  | "dart"
  | "go"
  | "ruby"
  | "python"
  | "java"
  | "csharp"
  | "php"

export type HarnessSpec = {
  language: HarnessLanguage
  extensions: string[]
  extractParams: (filePath: string) => ParamsSchema | Promise<ParamsSchema>
  serializeRenders?: boolean
  /** The language fills in missing params itself (Go's zero values), so don't require them. */
  hasZeroValues?: boolean
  buildHarness(
    dir: string,
    filename: string,
    params: Record<string, unknown>
  ): HarnessCommand | Promise<HarnessCommand>
}

export type HarnessCommand = {
  command: string[]
  cwd?: string
  stdin?: string
  env?: Record<string, string>
  timeoutMs?: number
  /** Turn raw tool output into the message people see. */
  formatError?: (output: string) => string
  cleanup?: () => void
}

const TOOLCHAIN_HINTS: Record<string, string> = {
  blood: "Install Blood from https://blood-lang.org",
  cargo: "Install Rust from https://rustup.rs",
  dart: "Install Dart from https://dart.dev/get-dart",
  dotnet: "Install the .NET SDK (8 or newer) from https://dotnet.microsoft.com/download",
  go: "Install Go from https://go.dev/dl",
  java: "Install a JDK (17 or newer), for example from https://adoptium.net",
  javac: "Install a JDK (17 or newer), for example from https://adoptium.net",
  php: "Install PHP 8 or newer from https://www.php.net/downloads",
  python3: "Install Python 3 from https://www.python.org/downloads",
  ruby: "Install Ruby from https://www.ruby-lang.org/en/downloads",
}

function ensureHarnessGitignore(dir: string) {
  const path = join(dir, ".gitignore")
  const entry = ".emailfn/"
  const current = existsSync(path) ? readFileSync(path, "utf8") : ""
  if (current.split(/\r?\n/).some((line) => line.trim() === entry)) return
  appendFileSync(path, `${current && !current.endsWith("\n") ? "\n" : ""}${entry}\n`)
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

/** A stable working directory, for toolchains that keep a build cache between renders. */
export function harnessDir(dir: string, language: HarnessLanguage, child = "run") {
  ensureHarnessGitignore(dir)
  const path = join(dir, ".emailfn", language, child)
  mkdirSync(path, { recursive: true })
  return path
}

/** An empty working directory. */
export function resetHarnessDir(dir: string, language: HarnessLanguage, child = "run") {
  rmSync(join(dir, ".emailfn", language, child), { recursive: true, force: true })
  return harnessDir(dir, language, child)
}

export function createHarnessRunDir(dir: string, language: HarnessLanguage) {
  return harnessDir(dir, language, `run-${randomUUID()}`)
}

export function cleanupDir(path: string) {
  rmSync(path, { recursive: true, force: true })
}

/** Working directory name for one template, unique even when two keys sanitize alike. */
export function templateSlug(dir: string, emailPath: string) {
  const key = relative(dir, emailPath)
  const hash = createHash("sha256").update(key).digest("hex").slice(0, 8)
  return `${safeModuleName(templateNameFromPath(emailPath))}_${hash}`
}

/**
 * Compile generated sources once and reuse the result until any of them changes, so editing a
 * variable in the viewer does not pay for a full Java or C# build.
 */
export async function buildOnce(
  buildDir: string,
  files: Record<string, string>,
  command: Omit<HarnessCommand, "cwd">
) {
  const key = createHash("sha256")
    .update(JSON.stringify([files, command.command]))
    .digest("hex")
  const stamp = join(buildDir, ".emailfn-build")
  if (existsSync(stamp) && readFileSync(stamp, "utf8") === key) return

  rmSync(buildDir, { recursive: true, force: true })
  mkdirSync(buildDir, { recursive: true })
  for (const [name, content] of Object.entries(files)) writeFileSync(join(buildDir, name), content)
  await runCommand({ ...command, cwd: buildDir })
  writeFileSync(stamp, key)
}

/** JSON with only ASCII characters, so it survives any locale on its way into a toolchain. */
export function asciiJson(value: unknown) {
  return JSON.stringify(value).replace(
    /[\u007f-\uffff]/g,
    (char) => `\\u${char.charCodeAt(0).toString(16).padStart(4, "0")}`
  )
}

/** Quote a path for languages whose double-quoted strings interpolate `$` or `#{}`. */
export function singleQuoted(value: string) {
  return `'${value.replace(/[\\']/g, "\\$&")}'`
}

export function posixRelative(fromDir: string, toPath: string) {
  const rel = relative(fromDir, toPath).split(sep).join("/")
  return rel.startsWith(".") ? rel : `./${rel}`
}

export function absolutePath(path: string) {
  return resolve(path).split(sep).join("/")
}

async function runCommand(command: HarnessCommand): Promise<string> {
  const [tool] = command.command
  const timeoutMs = command.timeoutMs ?? 30_000
  const env = { ...process.env, ...command.env }

  // Resolve first: a missing toolchain is the most common failure and deserves a clear message.
  if (!Bun.which(tool, { PATH: env.PATH })) throw new Error(missingToolMessage(tool))

  const proc = Bun.spawn(command.command, {
    cwd: command.cwd,
    env,
    stdin: command.stdin === undefined ? "ignore" : new Blob([command.stdin]),
    stdout: "pipe",
    stderr: "pipe",
  })
  let timedOut = false
  const timer = setTimeout(() => {
    timedOut = true
    proc.kill("SIGKILL")
  }, timeoutMs)

  try {
    const [stdout, stderr, exitCode] = await Promise.all([
      new Response(proc.stdout).text(),
      new Response(proc.stderr).text(),
      proc.exited,
    ])
    if (timedOut) {
      throw new Error(
        `Render stopped after ${timeoutMs / 1000}s. Check the template for an endless loop.`
      )
    }
    if (exitCode !== 0) {
      const output = stderr.trim() || stdout.trim() || `${tool} exited with ${exitCode}`
      // macOS ships java/javac stubs that exist on PATH without a runtime behind them.
      if (output.includes("Unable to locate a Java Runtime")) {
        throw new Error(missingToolMessage(tool))
      }
      throw new Error(command.formatError?.(output).trim() || output)
    }
    return stdout
  } finally {
    clearTimeout(timer)
  }
}

function missingToolMessage(tool: string) {
  const hint = TOOLCHAIN_HINTS[tool]
  return `"${tool}" was not found on your PATH.${hint ? ` ${hint}, then try again.` : ""}`
}

export async function runHarness(command: HarnessCommand): Promise<RenderResult> {
  try {
    return parseHarnessOutput(await runCommand(command))
  } finally {
    // Always clean up temporary harness dirs, even when the command cannot be spawned.
    command.cleanup?.()
  }
}

/** Find the harness response, ignoring anything the template printed while rendering. */
export function parseHarnessOutput(stdout: string): RenderResult {
  const start = stdout.lastIndexOf('{"html":')
  let output: Record<string, unknown> = {}
  try {
    if (start !== -1) output = JSON.parse(stdout.slice(start))
  } catch {
    // Reported below.
  }
  const { html, subject, text } = output
  if (typeof html !== "string") {
    throw new Error("The render function must return an HTML string.")
  }
  const result: RenderResult = { html }
  if (typeof subject === "string") result.subject = subject
  if (typeof text === "string") result.text = text
  return result
}
