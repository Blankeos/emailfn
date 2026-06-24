#!/usr/bin/env bun

import { existsSync } from "node:fs"
import { resolve } from "node:path"
import { parseArgs } from "node:util"
import { getAdapter } from "./adapters/index"
import { startServer } from "./server"

async function main() {
  const { values, positionals } = parseArgs({
    args: process.argv.slice(2),
    options: {
      dir: {
        type: "string",
        short: "d",
        default: "./src/emails",
      },
      port: {
        type: "string",
        short: "p",
        default: "3333",
      },
      adapter: {
        type: "string",
        short: "a",
        default: "ts",
      },
    },
    allowPositionals: true,
  })

  if (positionals[0] === "dev") {
    const dir = resolve(values.dir as string)
    if (!existsSync(dir)) {
      console.error(`📂🚫 Directory does not exist: ${dir}`)
      console.error(`   Create it or use --dir to point to your email templates.`)
      process.exit(1)
    }
    const port = parseInt(values.port as string, 10)
    const adapter = getAdapter(values.adapter as string)
    process.env.EMAILFN_DEV = "true"
    await startServer(dir, port, adapter)
  } else if (positionals[0] === "build") {
    console.log("ℹ️  emailfn dev generates language harnesses on demand; no standalone build yet.")
  } else {
    console.log(
      "Usage: emailfn dev [--dir ./src/emails] [--port 3333] [--adapter ts|rust|dart|go|ruby|python]"
    )
    console.log("       emailfn build")
  }
}

main()
