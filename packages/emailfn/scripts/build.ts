/**
 * Build what the npm package ships: the viewer (`dist/`), the CLI bundled with its libraries and
 * grammars (`lib/`), and the licenses of everything bundled into them.
 */
import { existsSync, readdirSync, readFileSync, rmSync, writeFileSync } from "node:fs"
import { dirname, join, resolve, sep } from "node:path"
import { build as buildViewer } from "vite"

const root = resolve(import.meta.dir, "..")
const bundledFiles = new Set<string>()

await buildViewer({
  root: join(root, "viewer"),
  plugins: [
    {
      name: "collect-bundled-files",
      generateBundle(_, bundle) {
        for (const chunk of Object.values(bundle)) {
          if (chunk.type !== "chunk") continue
          for (const id of Object.keys(chunk.modules)) {
            bundledFiles.add(id.replace(/^\0/, "").split("?")[0])
          }
        }
      },
    },
  ],
})

rmSync(join(root, "lib"), { recursive: true, force: true })
const result = await Bun.build({
  entrypoints: [join(root, "src/cli.ts")],
  outdir: join(root, "lib"),
  target: "bun",
  // Function names stay readable in stack traces.
  minify: { whitespace: true, syntax: true, identifiers: false },
  // Optional and macOS only: chokidar falls back to fs.watch, so the package is the same everywhere.
  external: ["fsevents"],
  naming: { asset: "[name].[ext]" },
  plugins: [
    {
      name: "collect-bundled-files",
      setup(build) {
        build.onLoad({ filter: /[\\/]node_modules[\\/]/ }, ({ path }) => {
          bundledFiles.add(path)
          return undefined
        })
      },
    },
  ],
})
if (!result.success) {
  for (const log of result.logs) console.error(log)
  process.exit(1)
}

// Bun writes this computer's folders into libraries that use `__dirname`.
const cli = join(root, "lib/cli.js")
const code = readFileSync(cli, "utf8").replace(
  /\b__dirname="[^"]*",__filename="[^"]*"/g,
  "__dirname=import.meta.dir,__filename=import.meta.path"
)
if (code.includes(resolve(root, "../.."))) {
  console.error("lib/cli.js contains a path from this computer")
  process.exit(1)
}
writeFileSync(cli, code)

/** The package folder a bundled file belongs to. */
function packageDir(file: string) {
  const at = file.lastIndexOf(`${sep}node_modules${sep}`)
  if (at < 0) return null
  const base = at + `${sep}node_modules${sep}`.length
  const parts = file.slice(base).split(sep)
  return file.slice(0, base) + parts.slice(0, parts[0].startsWith("@") ? 2 : 1).join(sep)
}

const packages = new Map<string, string>()
function addPackage(dir: string) {
  const { name, version, license } = JSON.parse(readFileSync(join(dir, "package.json"), "utf8"))
  const files = readdirSync(dir).filter((file) => /^(licen[cs]e|copying|notice)/i.test(file))
  const texts = files.map((file) => readFileSync(join(dir, file), "utf8").trim())
  packages.set(
    `${name}@${version}`,
    [`${name} ${version} (${license ?? "see below"})`, ...texts].join("\n\n")
  )
}

for (const file of bundledFiles) {
  const dir = packageDir(file)
  if (dir && existsSync(join(dir, "package.json"))) addPackage(dir)
}
// Reach the bundles without showing up as modules: styles, fonts, and the compiler in ts-morph.
for (const name of [
  "tailwindcss",
  "@fontsource-variable/instrument-sans",
  "@fontsource/ibm-plex-mono",
  "typescript",
]) {
  addPackage(dirname(Bun.resolveSync(`${name}/package.json`, root)))
}

const licenses = [...packages].sort(([a], [b]) => a.localeCompare(b)).map(([, text]) => text)
writeFileSync(
  join(root, "THIRD_PARTY_LICENSES.txt"),
  `emailfn includes these packages.\n\n${licenses.join(`\n\n${"-".repeat(80)}\n\n`)}\n`
)
console.log(`Built the viewer and CLI, with ${packages.size} bundled packages`)
