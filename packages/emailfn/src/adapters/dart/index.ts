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
import { extractDartParams } from "./params"

export const dartAdapter = createGeneratedHarnessAdapter({
  language: "dart",
  extensions: [".dart"],
  extractParams: extractDartParams,

  async buildHarness(dir, emailPath, params) {
    const moduleName = safeModuleName(templateNameFromPath(emailPath))
    const harnessDir = createHarnessRunDir(dir, "dart")
    const schema = await extractDartParams(emailPath)
    const propsExpression =
      Object.keys(schema).length > 0
        ? `${moduleName}.Props(${Object.entries(schema)
            .map(([name, def]) => {
              const value =
                def.type === "number"
                  ? `props[${jsString(name)}]`
                  : def.type === "boolean"
                    ? `props[${jsString(name)}] as bool?`
                    : `props[${jsString(name)}]?.toString()`
              const fallback =
                def.default === undefined
                  ? `(throw ArgumentError(${jsString(`Missing param: ${name}`)}))`
                  : jsString(def.default)
              return `${name}: ${value} ?? ${fallback}`
            })
            .join(", ")})`
        : "props"
    const harnessPath = join(harnessDir, "main.dart")
    writeFileSync(
      harnessPath,
      `import 'dart:convert';
import 'dart:io';
import ${jsString(posixRelative(harnessDir, emailPath))} as ${moduleName};

void main() async {
  final input = await stdin.transform(utf8.decoder).join();
  final props = jsonDecode(input) as Map<String, dynamic>;
  final html = await ${moduleName}.render(${propsExpression});
  print(jsonEncode({'html': html}));
}
`
    )

    return {
      command: ["dart", harnessPath],
      cwd: dir,
      stdin: jsString(params),
      cleanup: () => cleanupDir(harnessDir),
    }
  },
})
