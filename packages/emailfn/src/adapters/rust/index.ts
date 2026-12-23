import { mkdirSync, writeFileSync } from "node:fs"
import { join } from "node:path"
import { createGeneratedHarnessAdapter } from "../generated"
import {
  absolutePath,
  asciiJson,
  harnessDir,
  safeModuleName,
  templateNameFromPath,
  templateSlug,
} from "../harness"
import { collectSources, hasNoRenderArgs } from "../sources"
import { extractRustParams } from "./params"

export const rustAdapter = createGeneratedHarnessAdapter({
  language: "rust",
  extensions: [".rs"],
  extractParams: extractRustParams,
  serializeRenders: true,

  buildHarness(dir, emailPath, params) {
    const moduleName = (path: string) => safeModuleName(templateNameFromPath(path))
    const sources = collectSources(dir, emailPath, {
      extension: ".rs",
      declares: (file) => [moduleName(file.path)],
    })
    const template = moduleName(emailPath)
    const noArgs = hasNoRenderArgs(sources[0].source, "render")
    const name = templateSlug(dir, emailPath).toLowerCase()
    const crateDir = harnessDir(dir, "rust", name)
    mkdirSync(join(crateDir, "src"), { recursive: true })

    writeFileSync(
      join(crateDir, "Cargo.toml"),
      `[package]
name = "emailfn_${name}"
version = "0.0.0"
edition = "2021"

[dependencies]
serde = { version = "1", features = ["derive"] }
serde_json = "1"

[workspace]
`
    )
    const modules = sources
      .map(
        (file) =>
          `#[path = ${JSON.stringify(absolutePath(file.path))}]\npub mod ${moduleName(file.path)};`
      )
      .join("\n")
    writeFileSync(
      join(crateDir, "src", "main.rs"),
      `#![allow(warnings)]
use std::io::{self, Read};

${modules}

fn main() {
    let mut input = String::new();
    io::stdin().read_to_string(&mut input).unwrap();
${
  noArgs
    ? `    let html: String = ${template}::render().into();`
    : `    let props: ${template}::Props = serde_json::from_str(&input).unwrap_or_else(|error| {
        eprintln!("Could not read the variables into Props: {error}");
        std::process::exit(1);
    });
    let html: String = ${template}::render(props).into();`
}
    println!("\\n{}", serde_json::json!({ "html": html }));
}
`
    )

    return {
      command: ["cargo", "run", "--quiet", "--manifest-path", join(crateDir, "Cargo.toml")],
      cwd: dir,
      stdin: asciiJson(params),
      // One target directory for all templates, so dependencies compile once.
      env: { CARGO_TARGET_DIR: join(harnessDir(dir, "rust", "target")) },
      timeoutMs: 300_000,
      formatError: (output) =>
        output.replace(/\nnote: run with `RUST_BACKTRACE=1`[^\n]*/g, "").replace(/^\s*\n/, ""),
    }
  },
})
