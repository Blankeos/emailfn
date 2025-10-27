#!/usr/bin/env bun

import { parseArgs } from "util";
import { resolve } from "path";
import { startServer } from "./server";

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
});

if (positionals[0] === "dev") {
  const dir = resolve(values.dir as string);
  const port = parseInt(values.port as string, 10);
  startServer(dir, port);
} else {
  console.log("Usage: emailmaker dev [--dir ./emails] [--port 3333]");
}
