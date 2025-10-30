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
        default: "./emails",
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
      process.exit(1)
    }
    const port = parseInt(values.port as string, 10)
    process.env.EMAILMAKER_DEV = "true"
    await startServer(dir, port)
  } else {
    console.log("Usage: emailmaker dev [--dir ./emails] [--port 3333]")
  }
}

main()
