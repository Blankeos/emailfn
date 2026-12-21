#!/usr/bin/env bun

import { existsSync } from "node:fs"
import { resolve } from "node:path"
import commander from "commander"
import { adapters, detectAdapter, getAdapter } from "./adapters/index"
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
  .action(async (options: { dir: string; port: number; adapter?: string }) => {
    const dir = resolve(options.dir)

    if (!existsSync(dir)) {
      fail(
        `Directory does not exist: ${dir}\nCreate it or use --dir to point to your email templates.`
      )
    }

    const adapter = options.adapter
      ? getAdapter(options.adapter)
      : (detectAdapter(dir) ?? getAdapter("ts"))
    process.env.EMAILFN_DEV = "true"

    try {
      await startServer(dir, options.port, adapter)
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
  .command("build")
  .description("Generate language harnesses (currently handled on demand)")
  .action(() => {
    console.log("ℹ️  emailfn dev generates language harnesses on demand; no standalone build yet.")
  })

if (process.argv.length <= 2) {
  program.help()
}

await program.parseAsync(process.argv)
