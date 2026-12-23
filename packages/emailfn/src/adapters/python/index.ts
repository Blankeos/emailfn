import { readFileSync, writeFileSync } from "node:fs"
import { join } from "node:path"
import { createGeneratedHarnessAdapter } from "../generated"
import {
  absolutePath,
  asciiJson,
  cleanupDir,
  createHarnessRunDir,
  safeModuleName,
  templateNameFromPath,
} from "../harness"
import { hasNoRenderArgs } from "../sources"
import { extractPythonParams } from "./params"

export const pythonAdapter = createGeneratedHarnessAdapter({
  language: "python",
  extensions: [".py"],
  extractParams: extractPythonParams,

  async buildHarness(dir, emailPath, params) {
    const moduleName = safeModuleName(templateNameFromPath(emailPath))
    const harnessDir = createHarnessRunDir(dir, "python")
    const names = Object.keys(await extractPythonParams(emailPath))
    const source = readFileSync(emailPath, "utf8")
    const renderArgs = hasNoRenderArgs(source, "render")
      ? ""
      : /\bdef\s+render\s*\(\s*props\b/.test(source) && names.length === 0
        ? "props"
        : `**{name: props[name] for name in ${JSON.stringify(names)} if name in props}`
    const harnessPath = join(harnessDir, "main.py")
    // Paths are embedded as ASCII JSON, which is also a valid Python string literal.
    writeFileSync(
      harnessPath,
      `import asyncio
import importlib.util
import inspect
import json
import os
import sys

template = ${asciiJson(absolutePath(emailPath))}
sys.path[0:1] = [os.path.dirname(template), ${asciiJson(absolutePath(dir))}]
spec = importlib.util.spec_from_file_location(${asciiJson(moduleName)}, template)
module = importlib.util.module_from_spec(spec)
props = {name: value for name, value in json.loads(sys.stdin.read() or '{}').items() if value is not None}
spec.loader.exec_module(module)
html = module.render(${renderArgs})
if inspect.isawaitable(html):
    async def resolve():
        return await html
    html = asyncio.run(resolve())
print('\\n' + json.dumps({'html': html}))
`
    )

    return {
      command: ["python3", harnessPath],
      cwd: dir,
      stdin: asciiJson(params),
      env: { PYTHONDONTWRITEBYTECODE: "1" },
      formatError: formatPythonError,
      cleanup: () => cleanupDir(harnessDir),
    }
  },
})

/** Drop the harness and importlib frames that surround the template's own traceback. */
function formatPythonError(output: string) {
  return output.replace(
    / {2}File "(?:[^"\n]*\.emailfn[^"\n]*|<frozen importlib[^"\n]*)"[^\n]*\n(?: {4}[^\n]*\n)*/g,
    ""
  )
}
