#!/usr/bin/env bun

import { existsSync } from "fs"
import { resolve } from "path"
import { parseArgs } from "util"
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
    process.env.EMAILFN_DEV = "true"
    await startServer(dir, port)
  } else if (positionals[0] === "build") {
    console.log("ℹ️  TypeScript adapter doesn't need a build step (Bun runs .ts directly).")
  } else {
    console.log("Usage: emailfn dev [--dir ./src/emails] [--port 3333]")
    console.log("       emailfn build")
  }
}

main()
