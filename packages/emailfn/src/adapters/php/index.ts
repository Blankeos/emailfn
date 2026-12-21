import { writeFileSync } from "node:fs"
import { join } from "node:path"
import { createGeneratedHarnessAdapter } from "../generated"
import { cleanupDir, createHarnessRunDir, jsString, posixRelative } from "../harness"
import { extractPhpParams } from "./params"

export const phpAdapter = createGeneratedHarnessAdapter({
  language: "php",
  extensions: [".php"],
  extractParams: extractPhpParams,

  async buildHarness(dir, emailPath, params) {
    const harnessDir = createHarnessRunDir(dir, "php")
    const schema = await extractPhpParams(emailPath)
    const args = Object.keys(schema)
      .map(
        (name) =>
          `${name}: ($props[${jsString(name)}] ?? throw new InvalidArgumentException(${jsString(`Missing param: ${name}`)}))`
      )
      .join(", ")
    const renderCall = Object.keys(schema).length > 0 ? `render(${args})` : "render($props)"
    const harnessPath = join(harnessDir, "main.php")
    writeFileSync(
      harnessPath,
      `<?php
require ${jsString(posixRelative(harnessDir, emailPath))};
$props = json_decode(stream_get_contents(STDIN), true) ?: [];
$html = ${renderCall};
echo json_encode(['html' => $html]);
`
    )

    return {
      command: ["php", harnessPath],
      cwd: dir,
      stdin: jsString(params),
      cleanup: () => cleanupDir(harnessDir),
    }
  },
})
