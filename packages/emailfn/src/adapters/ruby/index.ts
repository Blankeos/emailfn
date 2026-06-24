import { createGeneratedHarnessAdapter } from "../generated"
import { jsString, posixRelative, writeHarness } from "../harness"

export const rubyAdapter = createGeneratedHarnessAdapter({
  language: "ruby",
  extensions: [".rb"],

  buildHarness(dir, emailPath, params) {
    const harnessDir = `${dir}/.emailfn/ruby`
    const harnessPath = writeHarness(
      dir,
      "ruby",
      "main.rb",
      `require 'json'
email_path = File.expand_path(${jsString(posixRelative(harnessDir, emailPath))}, __dir__)
$LOAD_PATH.unshift(File.dirname(email_path))
load email_path

props = JSON.parse(STDIN.read)
html = render(props)
puts JSON.generate({ html: html })
`
    )

    return {
      command: ["ruby", harnessPath],
      cwd: dir,
      stdin: jsString(params),
    }
  },
})
