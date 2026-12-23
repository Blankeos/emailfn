import { readFileSync, writeFileSync } from "node:fs"
import { join } from "node:path"
import { createGeneratedHarnessAdapter } from "../generated"
import { absolutePath, asciiJson, cleanupDir, createHarnessRunDir, singleQuoted } from "../harness"
import { hasNoRenderArgs } from "../sources"
import { extractRubyParams } from "./params"

export const rubyAdapter = createGeneratedHarnessAdapter({
  language: "ruby",
  extensions: [".rb"],
  extractParams: extractRubyParams,

  async buildHarness(dir, emailPath, params) {
    const harnessDir = createHarnessRunDir(dir, "ruby")
    const names = Object.keys(await extractRubyParams(emailPath))
    const renderArgs = hasNoRenderArgs(readFileSync(emailPath, "utf8"), "render")
      ? ""
      : names.length > 0
        ? `**props.select { |name, _| [${names.map(singleQuoted).join(", ")}].include?(name) }.transform_keys(&:to_sym)`
        : "props"
    const harnessPath = join(harnessDir, "main.rb")
    writeFileSync(
      harnessPath,
      `# encoding: utf-8
Encoding.default_external = Encoding::UTF_8
require 'json'
$LOAD_PATH.unshift(${singleQuoted(absolutePath(join(emailPath, "..")))}, ${singleQuoted(absolutePath(dir))})
props = JSON.parse(STDIN.read).reject { |_, value| value.nil? }
load ${singleQuoted(absolutePath(emailPath))}

html = render(${renderArgs})
puts "\\n" + JSON.generate({ html: html })
`
    )

    return {
      command: ["ruby", harnessPath],
      cwd: dir,
      stdin: asciiJson(params),
      formatError: (output) =>
        output
          .split("\n")
          .filter((line) => !/^\s+(?:\d+: )?from .*\.emailfn\//.test(line))
          .join("\n")
          .replace(/^\S*\.emailfn\/\S+ in [`'][^']*': /, ""),
      cleanup: () => cleanupDir(harnessDir),
    }
  },
})
