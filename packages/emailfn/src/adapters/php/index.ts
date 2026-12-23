import { readFileSync, writeFileSync } from "node:fs"
import { join } from "node:path"
import { createGeneratedHarnessAdapter } from "../generated"
import { absolutePath, asciiJson, cleanupDir, createHarnessRunDir, singleQuoted } from "../harness"
import { hasNoRenderArgs } from "../sources"
import { extractPhpParams } from "./params"

export const phpAdapter = createGeneratedHarnessAdapter({
  language: "php",
  extensions: [".php"],
  extractParams: extractPhpParams,

  async buildHarness(dir, emailPath, params) {
    const harnessDir = createHarnessRunDir(dir, "php")
    const names = Object.keys(await extractPhpParams(emailPath))
    const takesProps =
      names.length === 0 &&
      /\bfunction\s+render\s*\(\s*(?:array\s+)?\$props\b/.test(readFileSync(emailPath, "utf8"))
    const renderArgs = hasNoRenderArgs(readFileSync(emailPath, "utf8"), "render")
      ? ""
      : takesProps
        ? "$props"
        : // Only pass known params, by name, so PHP applies its own defaults to the rest.
          `...array_intersect_key($props, array_flip([${names.map(singleQuoted).join(", ")}]))`
    const harnessPath = join(harnessDir, "main.php")
    // The path has to be absolute: PHP resolves `./` and `../` from the working directory.
    writeFileSync(
      harnessPath,
      `<?php
$props = array_filter(json_decode(stream_get_contents(STDIN), true) ?: [], fn($value) => $value !== null);
require ${singleQuoted(absolutePath(emailPath))};
$html = render(${renderArgs});
echo "\\n", json_encode(['html' => $html], JSON_THROW_ON_ERROR | JSON_INVALID_UTF8_SUBSTITUTE);
`
    )

    return {
      command: [
        "php",
        "-d",
        "display_errors=stderr",
        "-d",
        "html_errors=0",
        "-d",
        "log_errors=0",
        harnessPath,
      ],
      cwd: dir,
      stdin: asciiJson(params),
      formatError: (output) =>
        output
          .replace(/^PHP /gm, "")
          .replace(/\nStack trace:[\s\S]*$/, "")
          .replace(/^Fatal error: Uncaught /m, ""),
      cleanup: () => cleanupDir(harnessDir),
    }
  },
})
