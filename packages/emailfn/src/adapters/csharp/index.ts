import { cpSync, readdirSync, writeFileSync } from "node:fs"
import { extname, join } from "node:path"
import { createGeneratedHarnessAdapter } from "../generated"
import {
  cleanupDir,
  createHarnessRunDir,
  jsString,
  pascalCase,
  templateNameFromPath,
} from "../harness"
import { extractCsharpParams } from "./params"

function rootCsharpFiles(dir: string) {
  return readdirSync(dir)
    .filter((item) => extname(item) === ".cs")
    .sort()
    .map((item) => ({ name: item, path: join(dir, item) }))
}

export const csharpAdapter = createGeneratedHarnessAdapter({
  language: "csharp",
  extensions: [".cs"],
  extractParams: extractCsharpParams,

  async buildHarness(dir, emailPath, params) {
    const runDir = createHarnessRunDir(dir, "csharp")
    const className = pascalCase(templateNameFromPath(emailPath))
    const propsType = `${className}Props`
    const schema = await extractCsharpParams(emailPath)

    for (const file of rootCsharpFiles(dir)) cpSync(file.path, join(runDir, file.name))

    const assignments = Object.entries(schema)
      .map(
        ([name, def]) =>
          `      ${pascalCase(name)} = ${csharpLiteral(params[name], def.type, name)},`
      )
      .join("\n")

    writeFileSync(
      join(runDir, "EmailfnMain.csproj"),
      `<Project Sdk="Microsoft.NET.Sdk">
  <PropertyGroup>
    <OutputType>Exe</OutputType>
    <TargetFramework>net8.0</TargetFramework>
    <RollForward>LatestMajor</RollForward>
    <ImplicitUsings>enable</ImplicitUsings>
    <Nullable>enable</Nullable>
    <StartupObject>EmailfnMain</StartupObject>
  </PropertyGroup>
</Project>
`
    )
    writeFileSync(
      join(runDir, "EmailfnMain.cs"),
      `using System;
using System.Text.Json;

public class EmailfnMain {
  public static void Main() {
    var props = new ${propsType} {
${assignments}
    };
    var html = ${className}.Render(props);
    Console.WriteLine(JsonSerializer.Serialize(new { html }));
  }

  public static T Missing<T>(string name) => throw new ArgumentException($"Missing param: {name}");
}
`
    )

    return {
      command: ["dotnet", "run", "--project", runDir],
      cwd: runDir,
      cleanup: () => cleanupDir(runDir),
    }
  },
})

function csharpLiteral(value: unknown, type: "string" | "number" | "boolean", name: string) {
  if (value === undefined) return `EmailfnMain.Missing<dynamic>(${jsString(name)})`
  if (type === "boolean") return value === true ? "true" : "false"
  if (type === "number")
    return Number.isFinite(Number(value))
      ? String(Number(value))
      : `EmailfnMain.Missing<dynamic>(${jsString(name)})`
  return jsString(String(value))
}
