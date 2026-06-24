import { createGeneratedHarnessAdapter } from "../generated"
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

  buildHarness(dir, emailPath, params) {
    const moduleName = safeModuleName(templateNameFromPath(emailPath))
    const harnessDir = `${dir}/.emailfn/dart`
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
  final html = await ${moduleName}.render(props);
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
