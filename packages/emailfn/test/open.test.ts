import { describe, expect, test } from "bun:test"
import { resolve } from "node:path"
import { browserOpenCommand, openBrowser } from "../src/core/openBrowser"

const cliPath = resolve(import.meta.dir, "../src/cli.ts")

describe("browser opening", () => {
  test("builds the platform-specific command", () => {
    expect(browserOpenCommand("http://localhost:3333", "darwin")).toEqual([
      "open",
      "http://localhost:3333",
    ])
    expect(browserOpenCommand("http://localhost:3333", "win32")).toEqual([
      "cmd",
      "/c",
      "start",
      "",
      "http://localhost:3333",
    ])
    expect(browserOpenCommand("http://localhost:3333", "linux")).toEqual([
      "xdg-open",
      "http://localhost:3333",
    ])
    expect(browserOpenCommand("http://localhost:3333", "freebsd" as NodeJS.Platform)).toEqual([
      "xdg-open",
      "http://localhost:3333",
    ])
  })

  test("spawns the platform command through the injected spawner", () => {
    const calls: string[][] = []
    const spawn = (command: string[]) => {
      calls.push(command)
    }

    expect(openBrowser("http://localhost:4000", { platform: "darwin", spawn })).toBe(true)
    expect(openBrowser("http://localhost:4000", { platform: "win32", spawn })).toBe(true)
    expect(openBrowser("http://localhost:4000", { platform: "linux", spawn })).toBe(true)
    expect(calls).toEqual([
      ["open", "http://localhost:4000"],
      ["cmd", "/c", "start", "", "http://localhost:4000"],
      ["xdg-open", "http://localhost:4000"],
    ])
  })

  test("returns false instead of throwing when spawning fails", () => {
    const spawn = () => {
      throw new Error("ENOENT")
    }
    expect(openBrowser("http://localhost:4000", { platform: "linux", spawn })).toBe(false)
  })

  test("dev exposes --open without starting a server for --help", () => {
    const proc = Bun.spawnSync([process.execPath, cliPath, "dev", "--help"], {
      stdout: "pipe",
      stderr: "pipe",
    })
    expect(proc.exitCode).toBe(0)
    expect(proc.stdout.toString()).toContain("--open")
  })
})
