import { createGeneratedHarnessAdapter } from "../generated"
import { extractDartParams } from "../params"
import {
  jsString,
  posixRelative,
  safeModuleName,
  templateNameFromPath,
  writeHarness,
} from "../harness"

export const dartAdapter = createGeneratedHarnessAdapter({
  language: "dart",
  extensions: [".dart"],
  extractParams: extractDartParams,

  buildHarness(dir, emailPath, params) {
    const moduleName = safeModuleName(templateNameFromPath(emailPath))
    const harnessDir = `${dir}/.emailfn/dart`
    const schema = extractDartParams(emailPath)
    const propsExpression =
      Object.keys(schema).length > 0
        ? `${moduleName}.Props(${Object.entries(schema)
            .map(([name, def]) => {
              const value =
                def.type === "number"
                  ? `props[${jsString(name)}]`
                  : `props[${jsString(name)}] as ${def.type === "boolean" ? "bool" : "String"}?`
              const fallback = def.default === undefined ? null : jsString(def.default)
              return `${name}: ${fallback === null ? value : `${value} ?? ${fallback}`}`
            })
            .join(", ")})`
        : "props"
    const harnessPath = writeHarness(
      dir,
      "dart",
      "main.dart",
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
    }
  },
})
