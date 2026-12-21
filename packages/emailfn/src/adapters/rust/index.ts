import { readdirSync } from "node:fs"
import { extname, join } from "node:path"
import { createGeneratedHarnessAdapter } from "../generated"
import {
  absolutePath,
  jsString,
  safeModuleName,
  templateNameFromPath,
  writeHarness,
} from "../harness"
import { extractRustParams } from "./params"

function rustString(value: string) {
  return JSON.stringify(value)
}

function rootRustFiles(dir: string) {
  return readdirSync(dir)
    .filter((item) => extname(item) === ".rs")
    .sort()
    .map((item) => ({ name: templateNameFromPath(item), path: join(dir, item) }))
}

export const rustAdapter = createGeneratedHarnessAdapter({
  language: "rust",
  extensions: [".rs"],
  extractParams: extractRustParams,
  serializeRenders: true,

  buildHarness(dir, emailPath, params) {
    const files = rootRustFiles(dir)
    const selected = templateNameFromPath(emailPath)
    const manifestPath = absolutePath(
      writeHarness(
        dir,
        "rust",
        "Cargo.toml",
        `[package]
name = "emailfn_generated"
version = "0.0.0"
edition = "2021"

[dependencies]
serde = { version = "1", features = ["derive"] }
serde_json = "1"
`
      )
    )

    const modules = files
      .map((file) => {
        const modName = safeModuleName(file.name)
        const visibility = file.name === selected ? "" : "pub "
        return `#[path = ${rustString(absolutePath(file.path))}]\n${visibility}mod ${modName};`
      })
      .join("\n")

    const selectedMod = safeModuleName(selected)
    writeHarness(
      dir,
      "rust",
      "src/main.rs",
      `use std::io::{self, Read};

${modules}

fn main() {
    let mut input = String::new();
    io::stdin().read_to_string(&mut input).unwrap();
    let props: ${selectedMod}::Props = serde_json::from_str(&input).unwrap();
    let html = ${selectedMod}::render(props);
    println!("{}", serde_json::json!({ "html": html }));
}
`
    )

    return {
      command: ["cargo", "run", "--quiet", "--manifest-path", manifestPath],
      cwd: dir,
      stdin: jsString(params),
    }
  },
})
