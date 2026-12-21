import { writeFileSync } from "node:fs"
import { join } from "node:path"
import { createGeneratedHarnessAdapter } from "../generated"
import { cleanupDir, createHarnessRunDir, jsString, posixRelative } from "../harness"
import { extractRubyParams } from "./params"

export const rubyAdapter = createGeneratedHarnessAdapter({
  language: "ruby",
  extensions: [".rb"],
  extractParams: extractRubyParams,

  async buildHarness(dir, emailPath, params) {
    const harnessDir = createHarnessRunDir(dir, "ruby")
    const schema = await extractRubyParams(emailPath)
    const renderCall =
      Object.keys(schema).length > 0 ? "render(**props.transform_keys(&:to_sym))" : "render(props)"
    const harnessPath = join(harnessDir, "main.rb")
    writeFileSync(
      harnessPath,
      `require 'json'
email_path = File.expand_path(${jsString(posixRelative(harnessDir, emailPath))}, __dir__)
$LOAD_PATH.unshift(File.dirname(email_path))
load email_path

props = JSON.parse(STDIN.read)
html = ${renderCall}
puts JSON.generate({ html: html })
`
    )

    return {
      command: ["ruby", harnessPath],
      cwd: dir,
      stdin: jsString(params),
      cleanup: () => cleanupDir(harnessDir),
    }
  },
})
