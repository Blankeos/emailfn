import { cpSync, existsSync, readFileSync, readdirSync, writeFileSync } from "node:fs"
import { extname, join, relative } from "node:path"
import { createGeneratedHarnessAdapter } from "../generated"
import { jsString, pascalCase, resetHarnessDir, templateNameFromPath } from "../harness"
import { extractGoParams } from "../params"

function rootGoFiles(dir: string) {
  return readdirSync(dir)
    .filter((item) => extname(item) === ".go")
    .sort()
    .map((item) => ({ name: templateNameFromPath(item), path: join(dir, item) }))
}

export const goAdapter = createGeneratedHarnessAdapter({
  language: "go",
  extensions: [".go"],
  extractParams: extractGoParams,

  buildHarness(dir, emailPath, params) {
    const runDir = resetHarnessDir(dir, "go")
    const files = rootGoFiles(dir)
    const selectedFunc = `Render${pascalCase(templateNameFromPath(emailPath))}`
    const schema = extractGoParams(emailPath)
    const propsType = Object.keys(schema).length > 0 ? findGoRenderPropsType(emailPath, selectedFunc) : "map[string]any"

    for (const file of files) {
      cpSync(file.path, join(runDir, `${file.name}.go`))
    }

    const goMod = existsSync(join(dir, "go.mod"))
      ? `module emailfn_generated

go 1.22

replace emails => ${relative(runDir, dir) || "."}
`
      : `module emailfn_generated

go 1.22
`
    writeFileSync(join(runDir, "go.mod"), goMod)
    writeFileSync(
      join(runDir, "emailfn_main.go"),
      `package main

import (
	"encoding/json"
	"fmt"
	"io"
	"os"
)

func main() {
	input, err := io.ReadAll(os.Stdin)
	if err != nil {
		panic(err)
	}
	var props ${propsType}
	if err := json.Unmarshal(input, &props); err != nil {
		panic(err)
	}
	html, err := ${selectedFunc}(props)
	if err != nil {
		panic(err)
	}
	response, err := json.Marshal(map[string]string{"html": html})
	if err != nil {
		panic(err)
	}
	fmt.Println(string(response))
}
`
    )

    return {
      command: ["go", "run", "."],
      cwd: runDir,
      stdin: jsString(params),
    }
  },
})

function findGoRenderPropsType(emailPath: string, renderName: string) {
  const source = readFileSync(emailPath, "utf8")
  return source.match(new RegExp(`func\\s+${renderName}\\s*\\(\\s*\\w+\\s+([A-Za-z_][\\w]*)`))?.[1] ?? "Props"
}
