#!/usr/bin/env bun

import { existsSync } from "node:fs"
import { resolve } from "node:path"
import commander from "commander"
import { adapters, detectAdapter, getAdapter } from "./adapters/index"
import { checkTemplates } from "./core/check"
import { openBrowser } from "./core/openBrowser"
import { startServer } from "./server"

const { Command, InvalidOptionArgumentError, Option } = commander
const version = "0.1.0"
const adapterNames = Object.keys(adapters)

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
  return name ? getAdapter(name) : (detectAdapter(dir) ?? getAdapter("ts"))
}

const program = new Command()

program
  .name("emailfn")
  .description("Preview and develop email templates from tiny functions")
  .usage("<COMMAND>")
  .version(version, "-V, --version", "Print version")

program
  .command("dev")
  .description("Start the email preview server with live reload")
  .option("-d, --dir <dir>", "Directory containing email templates", "./src/emails")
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
      fail(
        `Directory does not exist: ${dir}\nCreate it or use --dir to point to your email templates.`
      )
    }

    const adapter = resolveAdapter(dir, options.adapter)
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
  .option("-d, --dir <dir>", "Directory containing email templates", "./src/emails")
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
      fail(`${message}\nCreate it or use --dir to point to your email templates.`)
    }

    const adapter = resolveAdapter(dir, options.adapter)
    const report = await checkTemplates(dir, adapter)

    if (options.json) {
      console.log(JSON.stringify(report, null, 2))
    } else if (report.summary.total === 0) {
      console.log(`No templates found in ${dir} (adapter: ${adapter.name}).`)
    } else {
      for (const result of report.templates) {
        if (result.ok) {
          console.log(`✓ ${result.template}`)
        } else {
          console.log(`✗ ${result.template}  ${result.error}`)
        }
      }
      console.log("")
      console.log(
        `${report.summary.passed} passed, ${report.summary.failed} failed (${report.summary.total} templates, adapter: ${adapter.name})`
      )
    }

    if (!report.ok) process.exitCode = 1
  })

program
  .command("build")
  .description("Generate language harnesses (currently handled on demand)")
  .action(() => {
    console.log("ℹ️  emailfn dev generates language harnesses on demand; no standalone build yet.")
  })

if (process.argv.length <= 2) {
  program.help()
}

await program.parseAsync(process.argv)
