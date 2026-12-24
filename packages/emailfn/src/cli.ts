#!/usr/bin/env bun

import { existsSync } from "node:fs"
import { relative, resolve } from "node:path"
import commander from "commander"
import { adapterNames, detectAdapters, getAdapter } from "./adapters/index"
import { checkTemplates } from "./core/check"
import { getEmailFiles } from "./core/fileTree"
import { openBrowser } from "./core/openBrowser"
import { createTemplateFromStarter, TemplateCreateError } from "./core/templates"
import { startServer } from "./server"
import type { EmailAdapter } from "./types"

const { Command, InvalidOptionArgumentError, Option } = commander
const version = "0.1.0"
const DEFAULT_DIR = "./src/emails"

function parsePort(value: string) {
  const port = Number(value)

  if (!Number.isInteger(port) || port < 1 || port > 65535) {
    throw new InvalidOptionArgumentError("port must be an integer between 1 and 65535")
  }

  return port
}

function fail(message: string): never {
  console.error(message)
  process.exit(1)
}

function resolveAdapter(dir: string, name?: string) {
  if (name) return getAdapter(name)
  const found = detectAdapters(dir)
  const adapter = found.length === 1 ? found[0] : getAdapter("ts")
  if (found.length > 1) {
    console.error(
      `Found templates in several languages (${found.map((item) => item.name).join(", ")}). Using ${adapter.name}; pick another with --adapter.`
    )
  }
  return adapter
}

/** Say so when `welcome.js` is hidden by `welcome.ts`. Only one of them can be "welcome". */
function warnAboutIgnoredFiles(dir: string, adapter: EmailAdapter) {
  if (adapter.name !== "ts") return
  getEmailFiles(dir, adapter.extensions, undefined, (file, winner) => {
    console.error(`Ignoring ${file}, because ${winner} has the same name.`)
  })
}

function missingDirHint(dir: string) {
  const flag = dir === DEFAULT_DIR ? "" : ` --dir ${dir}`
  return `Run "emailfn init${flag}" to create it with a starter template, or point --dir at your templates.`
}

const program = new Command()

program
  .name("emailfn")
  .description("Preview and develop email templates from tiny functions")
  .usage("<COMMAND>")
  .version(version, "-V, --version", "Print version")

program
  .command("init")
  .description("Create a starter template")
  .option("-d, --dir <dir>", "Directory for your email templates", DEFAULT_DIR)
  .addOption(
    new Option("-a, --adapter <adapter>", "Template language").choices(adapterNames).default("ts")
  )
  .action((options: { dir: string; adapter: string }) => {
    try {
      const adapter = getAdapter(options.adapter)
      const { path } = createTemplateFromStarter(
        resolve(options.dir),
        options.adapter === "js" ? "welcome.js" : "welcome",
        "welcome",
        adapter
      )
      const flag = options.dir === DEFAULT_DIR ? "" : ` --dir ${options.dir}`
      const shown = relative(process.cwd(), path)
      console.log(
        `Created ${shown.startsWith("..") ? path : shown}\nPreview it with: emailfn dev${flag} --open`
      )
    } catch (error) {
      if (error instanceof TemplateCreateError) fail(error.message)
      throw error
    }
  })

program
  .command("dev")
  .description("Start the email preview server with live reload")
  .option("-d, --dir <dir>", "Directory containing email templates", DEFAULT_DIR)
  .option("-p, --port <port>", "Port for the preview server", parsePort, 3333)
  .addOption(
    new Option(
      "-a, --adapter <adapter>",
      "Template adapter to use. Auto-detected when omitted."
    ).choices(adapterNames)
  )
  .option("-o, --open", "Open the preview URL in your default browser")
  .action(async (options: { dir: string; port: number; adapter?: string; open?: boolean }) => {
    const dir = resolve(options.dir)

    if (!existsSync(dir)) {
      fail(`Directory does not exist: ${dir}\n${missingDirHint(options.dir)}`)
    }

    const adapter = resolveAdapter(dir, options.adapter)
    warnAboutIgnoredFiles(dir, adapter)
    process.env.EMAILFN_DEV = "true"

    try {
      const running = await startServer(dir, options.port, adapter)
      if (options.open) {
        const url = `http://localhost:${running.port}`
        if (!openBrowser(url)) {
          console.warn(`Could not open a browser automatically. Open ${url} manually.`)
        }
      }
    } catch (error) {
      const code = (error as NodeJS.ErrnoException)?.code
      if (code === "EADDRINUSE") {
        fail(
          `Port ${options.port} is already in use.\nTry a different port with --port ${options.port + 1}.`
        )
      }
      throw error
    }
  })

program
  .command("check")
  .description("Render every email template once and report failures")
  .option("-d, --dir <dir>", "Directory containing email templates", DEFAULT_DIR)
  .addOption(
    new Option(
      "-a, --adapter <adapter>",
      "Template adapter to use. Auto-detected when omitted."
    ).choices(adapterNames)
  )
  .option("--json", "Print the report as JSON")
  .action(async (options: { dir: string; adapter?: string; json?: boolean }) => {
    const dir = resolve(options.dir)

    if (!existsSync(dir)) {
      const message = `Directory does not exist: ${dir}`
      if (options.json) {
        console.log(
          JSON.stringify(
            {
              ok: false,
              dir,
              adapter: options.adapter ?? "ts",
              error: message,
              templates: [],
              summary: { total: 0, passed: 0, failed: 0 },
            },
            null,
            2
          )
        )
        process.exitCode = 1
        return
      }
      fail(`${message}\n${missingDirHint(options.dir)}`)
    }

    const adapter = resolveAdapter(dir, options.adapter)
    warnAboutIgnoredFiles(dir, adapter)
    // Templates may log while rendering. Keep that off stdout, which carries the report.
    const print = console.log
    console.log = console.info = console.debug = console.error
    const report = await checkTemplates(dir, adapter)
    console.log = print

    if (options.json) {
      console.log(JSON.stringify(report, null, 2))
    } else if (report.summary.total === 0) {
      console.log(`No templates found in ${dir} (adapter: ${adapter.name}).`)
    } else {
      for (const result of report.templates) {
        if (result.ok) {
          console.log(`✓ ${result.template}`)
        } else {
          const location = result.location ? ` (${result.location})` : ""
          console.log(`✗ ${result.template}  ${result.error}${location}`)
        }
      }
      console.log("")
      console.log(
        `${report.summary.passed} passed, ${report.summary.failed} failed (${report.summary.total} templates, adapter: ${adapter.name})`
      )
    }

    if (!report.ok) process.exitCode = 1
  })

if (process.argv.length <= 2) {
  program.help()
}

await program.parseAsync(process.argv)
