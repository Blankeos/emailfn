import { existsSync, writeFileSync } from "node:fs"
import { dirname, join } from "node:path"
import { createGeneratedHarnessAdapter } from "../generated"
import { absolutePath, asciiJson, resetHarnessDir, templateNameFromPath } from "../harness"
import { collectSources, type SourceFile } from "../sources"
import { extractGoParams, readGoRender } from "./params"

/** Package-level names in a Go file, including those in grouped declarations. */
function declaredNames({ path, source }: SourceFile) {
  if (path.endsWith("_test.go")) return []
  const names = [...source.matchAll(/^func\s+(?:\([^)]*\)\s*)?(\w+)/gm)].map((match) => match[1])
  for (const match of source.matchAll(/^(?:type|var|const)\s+(\w+)/gm)) names.push(match[1])
  for (const group of source.matchAll(/^(?:type|var|const)\s*\(([\s\S]*?)^\)/gm)) {
    for (const match of group[1].matchAll(/^\s(\w+)/gm)) names.push(match[1])
  }
  return names.filter((name) => name !== "init" && name !== "main" && name !== "_")
}

/** True when the templates live in a Go module, so its packages and dependencies are available. */
function isInsideGoModule(dir: string) {
  for (let current = dir; ; current = dirname(current)) {
    if (existsSync(join(current, "go.mod"))) return true
    if (dirname(current) === current) return false
  }
}

export const goAdapter = createGeneratedHarnessAdapter({
  language: "go",
  extensions: [".go"],
  extractParams: extractGoParams,
  serializeRenders: true,
  hasZeroValues: true,

  async buildHarness(dir, emailPath, params) {
    const render = await readGoRender(emailPath)
    if (!render.found) {
      throw new Error(`${templateNameFromPath(emailPath)}.go must define "func ${render.name}".`)
    }

    const runDir = resetHarnessDir(dir, "go")
    const sources = collectSources(dir, emailPath, { extension: ".go", declares: declaredNames })
    sources.forEach((file, index) => {
      // Go skips files that start with `_`, so partials need a new name. The line directive keeps
      // compiler errors and panics pointing at the real file.
      const source = file.source.replace(/^package\s+\w+/m, "package main")
      writeFileSync(
        join(runDir, `template${index}.go`),
        `//line ${absolutePath(file.path)}:1\n${source}`
      )
    })

    if (!isInsideGoModule(dir)) {
      writeFileSync(join(runDir, "go.mod"), "module emailfn_generated\n\ngo 1.21\n")
    }
    const readProps = render.propsType
      ? `	input, err := io.ReadAll(os.Stdin)
	if err != nil {
		fail(err)
	}
	var props ${render.propsType}
	if err := json.Unmarshal(input, &props); err != nil {
		fail(fmt.Errorf("could not read the variables: %w", err))
	}
`
      : "	_, _ = io.ReadAll(os.Stdin)\n"
    const call = `${render.name}(${render.propsType ? "props" : ""})`
    writeFileSync(
      join(runDir, "emailfn_main.go"),
      `package main

import (
	"encoding/json"
	"fmt"
	"io"
	"os"
)

func fail(err error) {
	fmt.Fprintln(os.Stderr, err)
	os.Exit(1)
}

func main() {
${readProps}${
  render.returnsError
    ? `	html, renderErr := ${call}
	if renderErr != nil {
		fail(renderErr)
	}
`
    : `	html := ${call}
`
}	response, err := json.Marshal(map[string]string{"html": string(html)})
	if err != nil {
		fail(err)
	}
	fmt.Println("\\n" + string(response))
}
`.replaceAll("fail(", "emailfnFail(")
    )

    return {
      command: ["go", "run", "."],
      cwd: runDir,
      stdin: asciiJson(params),
      timeoutMs: 120_000,
      formatError: formatGoError,
    }
  },
})

function formatGoError(output: string) {
  return output
    .split("\n")
    .filter((line) => !/^(?:# |exit status \d+$|goroutine \d+ )/.test(line))
    .join("\n")
    .replace(/\n\s*main\.main\(\)\n[^\n]*/g, "")
}
