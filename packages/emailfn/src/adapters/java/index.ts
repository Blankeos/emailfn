import { join } from "node:path"
import { createGeneratedHarnessAdapter } from "../generated"
import { buildOnce, harnessDir, pascalCase, templateNameFromPath, templateSlug } from "../harness"
import { collectSources, hasNoRenderArgs, type SourceFile } from "../sources"
import { extractJavaParams, type JavaProps, readJavaProps } from "./params"

const PARSERS: Record<string, string> = {
  byte: "Byte.parseByte",
  short: "Short.parseShort",
  int: "Integer.parseInt",
  integer: "Integer.parseInt",
  long: "Long.parseLong",
  float: "Float.parseFloat",
  double: "Double.parseDouble",
  boolean: "Boolean.parseBoolean",
}

function declaredTypes({ source }: SourceFile) {
  return [...source.matchAll(/\b(?:class|interface|enum|record)\s+(\w+)/g)]
    .map((match) => match[1])
    .filter((name) => name !== "Props")
}

export const javaAdapter = createGeneratedHarnessAdapter({
  language: "java",
  extensions: [".java"],
  extractParams: extractJavaParams,
  serializeRenders: true,

  async buildHarness(dir, emailPath, params) {
    const className = pascalCase(templateNameFromPath(emailPath))
    const sources = collectSources(dir, emailPath, {
      extension: ".java",
      declares: declaredTypes,
    })
    if (!declaredTypes(sources[0]).includes(className)) {
      throw new Error(
        `${templateNameFromPath(emailPath)}.java must declare "class ${className}" with a static render method.`
      )
    }

    const files: Record<string, string> = {}
    for (const file of sources) {
      // javac requires a public type to live in a file with the same name.
      const publicType = file.source.match(
        /^\s*public\s+(?:(?:final|abstract|sealed)\s+)*(?:class|interface|enum|record)\s+(\w+)/m
      )?.[1]
      const name = publicType ?? pascalCase(templateNameFromPath(file.path))
      files[`${name}.java`] = file.source.replace(/^\s*package\s+[\w.]+\s*;/m, (match) =>
        match.replace(/[^\n]/g, " ")
      )
    }

    const props = await readJavaProps(emailPath)
    files["EmailfnMain.java"] = mainClass(
      className,
      props,
      hasNoRenderArgs(sources[0].source, "render")
    )

    const buildDir = join(harnessDir(dir, "java"), "..", templateSlug(dir, emailPath))
    await buildOnce(buildDir, files, {
      command: ["javac", "-encoding", "UTF-8", "-nowarn", ...Object.keys(files)],
      timeoutMs: 120_000,
    })

    return {
      command: ["java", "-XX:TieredStopAtLevel=1", "-Xshare:auto", "-cp", ".", "EmailfnMain"],
      cwd: buildDir,
      stdin: Object.entries(params)
        .filter(([, value]) => value !== undefined && value !== null)
        .map(([name, value]) => `${name}=${encodeURIComponent(String(value))}\n`)
        .join(""),
      formatError: formatJavaError,
    }
  },
})

function formatJavaError(output: string) {
  return output
    .split("\n")
    .filter((line) => !/^\s+at (?:EmailfnMain|java\.base)\b/.test(line))
    .join("\n")
    .replace(/^Exception in thread "main" /, "")
}

function mainClass(className: string, props: JavaProps, noArgs: boolean) {
  const read = (field: JavaProps["fields"][number]) => {
    const parser = PARSERS[field.javaType.toLowerCase()]
    const value = `values.get("${field.name}")`
    return parser ? `${parser}(${value})` : value
  }
  const construct = props.isRecord
    ? `    ${className}.Props props = new ${className}.Props(${props.fields.map(read).join(", ")});`
    : [
        `    ${className}.Props props = new ${className}.Props();`,
        ...props.fields.map(
          (field) =>
            `    if (values.containsKey("${field.name}")) props.${field.name} = ${read(field)};`
        ),
      ].join("\n")

  return `import java.io.*;
import java.net.URLDecoder;
import java.nio.charset.StandardCharsets;
import java.util.*;

public class EmailfnMain {
  public static void main(String[] args) throws Exception {
    Map<String, String> values = new HashMap<>();
    BufferedReader input = new BufferedReader(new InputStreamReader(System.in, StandardCharsets.UTF_8));
    for (String line = input.readLine(); line != null; line = input.readLine()) {
      int split = line.indexOf('=');
      values.put(line.substring(0, split), URLDecoder.decode(line.substring(split + 1), "UTF-8"));
    }
${noArgs ? "" : `${construct}\n`}    String html = ${className}.render(${noArgs ? "" : "props"});
    PrintStream out = new PrintStream(new FileOutputStream(FileDescriptor.out), true, "UTF-8");
    out.println("\\n{\\"html\\":" + quote(html) + "}");
  }

  static String quote(String value) {
    if (value == null) return "null";
    StringBuilder out = new StringBuilder("\\"");
    for (char c : value.toCharArray()) {
      if (c == '"' || c == '\\\\') out.append('\\\\').append(c);
      else if (c < 0x20) out.append(String.format("\\\\u%04x", (int) c));
      else out.append(c);
    }
    return out.append('"').toString();
  }
}
`
}
