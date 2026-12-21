import { writeFileSync } from "node:fs"
import { join } from "node:path"
import { createGeneratedHarnessAdapter } from "../generated"
import {
  cleanupDir,
  createHarnessRunDir,
  jsString,
  posixRelative,
  safeModuleName,
  templateNameFromPath,
} from "../harness"
import { extractPythonParams } from "./params"

export const pythonAdapter = createGeneratedHarnessAdapter({
  language: "python",
  extensions: [".py"],
  extractParams: extractPythonParams,

  async buildHarness(dir, emailPath, params) {
    const moduleName = safeModuleName(templateNameFromPath(emailPath))
    const harnessDir = createHarnessRunDir(dir, "python")
    const schema = await extractPythonParams(emailPath)
    const renderCall =
      Object.keys(schema).length > 0 ? "module.render(**props)" : "module.render(props)"
    const harnessPath = join(harnessDir, "main.py")
    writeFileSync(
      harnessPath,
      `import importlib.util
import json
import pathlib
import sys

module_path = pathlib.Path(__file__).parent / ${jsString(posixRelative(harnessDir, emailPath))}
sys.path.insert(0, str(module_path.parent))
spec = importlib.util.spec_from_file_location(${jsString(moduleName)}, module_path)
module = importlib.util.module_from_spec(spec)
spec.loader.exec_module(module)
props = json.loads(sys.stdin.read() or '{}')
html = ${renderCall}
print(json.dumps({'html': html}))
`
    )

    return {
      command: ["python3", harnessPath],
      cwd: dir,
      stdin: jsString(params),
      cleanup: () => cleanupDir(harnessDir),
    }
  },
})
