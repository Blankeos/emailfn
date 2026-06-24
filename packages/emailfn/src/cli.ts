#!/usr/bin/env bun

import { existsSync } from "fs"
import { resolve } from "path"
import { parseArgs } from "util"
import { startServer } from "./server"
import type { AdapterName } from "./types"

async function main() {
  const { values, positionals } = parseArgs({
    args: process.argv.slice(2),
    options: {
      dir: {
        type: "string",
        short: "d",
        default: "./emails",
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

  const adapter = (values.adapter as string) || "ts"
  if (adapter !== "ts" && adapter !== "rust") {
    console.error(`🚫 Unknown adapter: ${adapter}. Supported: ts, rust`)
    process.exit(1)
  }

  if (positionals[0] === "dev") {
    const dir = resolve(values.dir as string)
    if (!existsSync(dir)) {
      console.error(`📂🚫 Directory does not exist: ${dir}`)
      process.exit(1)
    }
    const port = parseInt(values.port as string, 10)
    process.env.EMAILFN_DEV = "true"
    await startServer(dir, port, adapter as AdapterName)
  } else if (positionals[0] === "build") {
    if (adapter === "rust") {
      console.log("🦀 Rust build not yet implemented. Coming soon.")
      return
    }
    console.log("ℹ️  TypeScript adapter doesn't need a build step (Bun runs .ts directly).")
  } else {
    console.log("Usage: emailfn dev [--dir ./emails] [--port 3333] [--adapter ts|rust]")
    console.log("       emailfn build --adapter rust")
  }
}

main()
