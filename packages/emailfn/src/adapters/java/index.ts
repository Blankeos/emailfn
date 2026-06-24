import { cpSync, readdirSync, writeFileSync } from "node:fs"
import { extname, join } from "node:path"
import { createGeneratedHarnessAdapter } from "../generated"
import { ensureHarnessDir, jsString, pascalCase, templateNameFromPath } from "../harness"
import { extractJavaParams } from "./params"

function rootJavaFiles(dir: string) {
  return readdirSync(dir)
    .filter((item) => extname(item) === ".java")
    .sort()
    .map((item) => ({ name: item, path: join(dir, item) }))
}

export const javaAdapter = createGeneratedHarnessAdapter({
  language: "java",
  extensions: [".java"],
  extractParams: extractJavaParams,
  serializeRenders: true,

  async buildHarness(dir, emailPath, params) {
    const runDir = ensureHarnessDir(dir, "java")
    const className = pascalCase(templateNameFromPath(emailPath))
    const schema = await extractJavaParams(emailPath)

    for (const file of rootJavaFiles(dir)) cpSync(file.path, join(runDir, file.name))

    const assignments = Object.entries(schema)
      .map(([name, def]) => `    props.${name} = ${javaLiteral(params[name], def.type, name)};`)
      .join("\n")

    writeFileSync(
      join(runDir, "EmailfnMain.java"),
      `public class EmailfnMain {
  public static void main(String[] args) throws Exception {
    ${className}.Props props = new ${className}.Props();
${assignments}
    String html = ${className}.render(props);
    System.out.println("{\\\"html\\\":" + quote(html) + "}");
  }

  static <T> T missing(String name) {
    throw new IllegalArgumentException("Missing param: " + name);
  }

  static String quote(String value) {
    if (value == null) return "null";
    StringBuilder out = new StringBuilder("\\\"");
    for (int i = 0; i < value.length(); i++) {
      char c = value.charAt(i);
      switch (c) {
        case '\\"': out.append("\\\\\\\""); break;
        case '\\\\': out.append("\\\\\\\\"); break;
        case '\\b': out.append("\\\\b"); break;
        case '\\f': out.append("\\\\f"); break;
        case '\\n': out.append("\\\\n"); break;
        case '\\r': out.append("\\\\r"); break;
        case '\\t': out.append("\\\\t"); break;
        default:
          if (c < 0x20) out.append(String.format("\\\\u%04x", (int)c));
          else out.append(c);
      }
    }
    return out.append("\\\"").toString();
  }
}
`
    )

    return {
      command: ["sh", "-c", "javac *.java && java EmailfnMain"],
      cwd: runDir,
    }
  },
})

function javaLiteral(value: unknown, type: "string" | "number" | "boolean", name: string) {
  if (value === undefined) return `missing(${jsString(name)})`
  if (type === "boolean") return value === true ? "true" : "false"
  if (type === "number") return Number.isFinite(Number(value)) ? String(Number(value)) : `missing(${jsString(name)})`
  return jsString(String(value))
}
