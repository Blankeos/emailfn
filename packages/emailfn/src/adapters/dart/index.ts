import { readFileSync, writeFileSync } from "node:fs"
import { join } from "node:path"
import { createGeneratedHarnessAdapter } from "../generated"
import { asciiJson, cleanupDir, createHarnessRunDir, posixRelative, singleQuoted } from "../harness"
import { hasNoRenderArgs } from "../sources"
import { extractDartParams, readDartProps } from "./params"

const CONVERT: Record<string, string> = {
  int: " as int",
  num: " as num",
  double: " as num).toDouble(",
  bool: " as bool",
  String: ".toString()",
}

export const dartAdapter = createGeneratedHarnessAdapter({
  language: "dart",
  extensions: [".dart"],
  extractParams: extractDartParams,

  async buildHarness(dir, emailPath, params) {
    const harnessDir = createHarnessRunDir(dir, "dart")
    const props = await readDartProps(emailPath)
    // Params without a value are left out so the constructor applies its own default.
    const args = props.fields
      .filter(({ name }) => params[name] !== undefined && params[name] !== null)
      .map(({ name, dartType }) => `${name}: (props['${name}']${CONVERT[dartType]})`)
      .join(", ")
    const renderArgs = hasNoRenderArgs(readFileSync(emailPath, "utf8"), "render")
      ? ""
      : props.exists
        ? `template.Props(${args})`
        : "props"
    const harnessPath = join(harnessDir, "main.dart")
    writeFileSync(
      harnessPath,
      `import 'dart:convert';
import 'dart:io';
import ${singleQuoted(posixRelative(harnessDir, emailPath)).replaceAll("$", "\\$")} as template;

void main() async {
  final input = await stdin.transform(utf8.decoder).join();
  // ignore: unused_local_variable
  final props = jsonDecode(input) as Map<String, dynamic>;
  // ignore: await_only_futures
  final html = await template.render(${renderArgs});
  stdout.add(utf8.encode('\\n' + jsonEncode({'html': html})));
  await stdout.flush();
}
`
    )

    return {
      command: ["dart", harnessPath],
      cwd: dir,
      stdin: asciiJson(params),
      timeoutMs: 60_000,
      cleanup: () => cleanupDir(harnessDir),
    }
  },
})
