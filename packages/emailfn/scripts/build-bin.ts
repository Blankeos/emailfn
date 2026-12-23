/** Compile the standalone `emailfn` binary with the built viewer inside it. */
import { existsSync, readdirSync, readFileSync } from "node:fs"
import { join, sep } from "node:path"

const root = join(import.meta.dir, "..")
const dist = join(root, "dist")
if (!existsSync(join(dist, "index.html"))) {
  console.error("Build the viewer first: bun run build:vite")
  process.exit(1)
}

const viewer: Record<string, string> = {}
for (const entry of readdirSync(dist, { recursive: true, withFileTypes: true })) {
  if (!entry.isFile()) continue
  const path = join(entry.parentPath, entry.name)
  const key = path
    .slice(dist.length + 1)
    .split(sep)
    .join("/")
  viewer[key] = readFileSync(path).toString("base64")
}

const result = await Bun.build({
  entrypoints: [join(root, "src/cli.ts")],
  compile: { outfile: join(root, "emailfn") },
  plugins: [
    {
      name: "embed-viewer",
      setup(build) {
        build.onLoad({ filter: /[\\/]embeddedViewer\.ts$/ }, () => ({
          contents: `export const embeddedViewer = ${JSON.stringify(viewer)}`,
          loader: "ts",
        }))
      },
    },
  ],
})

if (!result.success) {
  for (const log of result.logs) console.error(log)
  process.exit(1)
}
console.log(`Built emailfn with ${Object.keys(viewer).length} viewer files`)
