import { join } from "node:path"
import { createGeneratedHarnessAdapter } from "../generated"
import {
  absolutePath,
  asciiJson,
  buildOnce,
  harnessDir,
  pascalCase,
  templateNameFromPath,
  templateSlug,
} from "../harness"
import { collectSources, hasNoRenderArgs, type SourceFile } from "../sources"
import { extractCsharpParams } from "./params"

const PROJECT = `<Project Sdk="Microsoft.NET.Sdk">
  <PropertyGroup>
    <OutputType>Exe</OutputType>
    <TargetFramework>net8.0</TargetFramework>
    <RollForward>LatestMajor</RollForward>
    <ImplicitUsings>enable</ImplicitUsings>
    <Nullable>enable</Nullable>
    <StartupObject>EmailfnMain</StartupObject>
    <SatelliteResourceLanguages>en</SatelliteResourceLanguages>
    <TreatWarningsAsErrors>false</TreatWarningsAsErrors>
  </PropertyGroup>
</Project>
`

function declaredNames({ source }: SourceFile) {
  const types = source.matchAll(
    /\b(?:class|interface|enum|struct|record)\s+(?!struct\b|class\b)(\w+)/g
  )
  // Extension methods are used without naming the static class that holds them.
  const extensions = source.matchAll(/\b(\w+)\s*(?:<[^<>]*>)?\s*\(\s*this\s/g)
  return [...types, ...extensions].map((match) => match[1])
}

export const csharpAdapter = createGeneratedHarnessAdapter({
  language: "csharp",
  extensions: [".cs"],
  extractParams: extractCsharpParams,
  serializeRenders: true,

  async buildHarness(dir, emailPath, params) {
    const className = pascalCase(templateNameFromPath(emailPath))
    const sources = collectSources(dir, emailPath, { extension: ".cs", declares: declaredNames })
    const template = sources[0].source
    if (!declaredNames(sources[0]).includes(className)) {
      throw new Error(
        `${templateNameFromPath(emailPath)}.cs must declare "class ${className}" with a static Render method.`
      )
    }

    const propsType =
      template.match(/\b[Ss]tring\s+Render\s*\(\s*([\w.]+)/)?.[1] ?? `${className}Props`
    const namespaces = new Set(
      sources.flatMap(({ source }) =>
        [...source.matchAll(/^\s*namespace\s+([\w.]+)/gm)].map((match) => match[1])
      )
    )
    const files: Record<string, string> = {
      "EmailfnMain.csproj": PROJECT,
      "EmailfnMain.cs": `using System.Text.Json;
${[...namespaces].map((name) => `using ${name};`).join("\n")}

public class EmailfnMain {
  public static void Main() {
    var options = new JsonSerializerOptions { PropertyNameCaseInsensitive = true, IncludeFields = true };
    var input = Console.In.ReadToEnd();
    ${
      hasNoRenderArgs(template, "Render")
        ? `var html = ${className}.Render();`
        : `var html = ${className}.Render(JsonSerializer.Deserialize<${propsType}>(input, options)!);`
    }
    Console.WriteLine();
    Console.WriteLine(JsonSerializer.Serialize(new { html }));
  }
}
`,
    }
    sources.forEach((file, index) => {
      // Compiler errors and stack traces then point at the real file.
      files[`Template${index}.cs`] = `#line 1 "${absolutePath(file.path)}"\n${file.source}`
    })

    const buildDir = join(harnessDir(dir, "csharp"), "..", templateSlug(dir, emailPath))
    await buildOnce(buildDir, files, {
      command: ["dotnet", "build", "--nologo", "-v", "quiet", "-o", "out"],
      env: DOTNET_ENV,
      timeoutMs: 180_000,
      formatError: formatCsharpError,
    })

    return {
      command: ["dotnet", join(buildDir, "out", "EmailfnMain.dll")],
      cwd: dir,
      env: DOTNET_ENV,
      stdin: asciiJson(params),
      formatError: formatCsharpError,
    }
  },
})

const DOTNET_ENV = { DOTNET_CLI_TELEMETRY_OPTOUT: "1", DOTNET_NOLOGO: "1" }

function formatCsharpError(output: string) {
  const errors = output
    .split("\n")
    .filter((line) => /: error \w+:/.test(line))
    .map((line) => line.replace(/\s*\[[^\]]*EmailfnMain\.csproj\]\s*$/, "").trim())
  if (errors.length > 0) return [...new Set(errors)].join("\n")
  return output
    .split("\n")
    .filter((line) => !/^\s+at (?:EmailfnMain|System)\./.test(line))
    .join("\n")
    .replace(/^Unhandled exception\. /, "")
}
