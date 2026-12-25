# Emailfn — Repository Guide

> **Using emailfn in another project?** You don't need this file, which is for changing emailfn itself.
> Run `bunx emailfn` there, or read "For coding agents" in `README.md`.

Emailfn is a tiny dev CLI for previewing email templates in any language. A template is just
a function (or module convention) that returns an HTML string. No JSX, no DSL, no config file.

This is a Bun workspace monorepo. There is no Turbo task graph; use root `bun run` scripts.

## Repository layout

- `packages/emailfn/` — the CLI, HTTP/WebSocket preview server, language adapters, and SolidJS viewer.
  - `src/cli.ts` — `emailfn init`, `dev`, `check`, and `render` commands (Commander).
  - `src/server.ts` — Bun HTTP server + `crossws` WebSocket reload endpoint; serves the built viewer.
  - `src/adapters/` — one adapter per language, registered in `src/adapters/index.ts`:
    - TypeScript adapter (`ts`, or `js`): dynamic import of `.ts`, `.js` and `.mjs` templates via
      `core/moduleCache.ts`. `ts/jsdoc.ts` rewrites a JS file's JSDoc as TypeScript for `params.ts`,
      and guesses from the names the function reads when there is none.
    - Generated-harness adapters (`rust`, `dart`, `go`, `ruby`, `python`, `java`, `csharp`, `php`,
      `blood`):
      share `adapters/generated.ts`; each writes a small temp harness under `<emailDir>/.emailfn/`
      and runs the language toolchain on it to render.
    - `harness.ts` — harness directory/gitignore management, process spawning, JSON output parsing.
    - `literals.ts` — parses default/example literals written in each language; anything that is not
      a literal stays `undefined` so the language evaluates it.
    - `sources.ts` — picks the template plus only the helpers it references, so a broken sibling
      cannot break a render.
    - `params.ts` per adapter — extracts param schema using `web-tree-sitter` (`core/ast.ts`),
      `ts-morph` (TypeScript), or a small hand-written reader (Blood).
  - `src/core/` — shared logic: `fileTree.ts` (scanning/key resolution), `runner.ts` (template
    resolution, default/example seeding), `params.ts` (schema defaults/query parsing),
    `check.ts` (render every template once), `render.ts` (render one for `emailfn render`), `help.ts` (help text), `errors.ts` (message + `file:line` of a failure),
    `languageStarters.ts` (welcome starter for each non-TS language), `watch.ts` (ignore dot
    paths), `moduleCache.ts` (fresh Bun.build bundle per render so imported helpers reload), `templates.ts` (viewer
    starters), `payloads.ts`, `http.ts`, `staticServe.ts`, `openBrowser.ts`.
  - `src/types.ts` — `EmailAdapter`, `ParamsSchema`/`ParamDef`, `FileNode`, `AdapterName`.
  - `viewer/` — SolidJS + Vite + Tailwind SPA (`src/`), built to `packages/emailfn/dist/`.
    - `components/viewer.tsx` is the whole viewer. It gets its data through `ViewerApi` (`api.ts`):
      `httpApi` talks to the CLI's server. The site's home page runs the same component with
      `embedded` and `playgroundApi`, so check both after changing it.
    - `theme.css` holds the colors, type and shadows, shared with the site. The look: one neutral
      surface, soft fills and no outlines, and the email as the only raised thing. Icons are Tabler
      outline, drawn with the `icon` utility.
  - `test/` — `bun:test` suites for adapters, core, check, server, browser opening.
  - `emails/` — example templates used by `emailfn check` and manual preview.
  - `scripts/build.ts` — builds what npm ships: the viewer to `dist/`, and the CLI bundled with its
    libraries and grammars to `lib/`, plus `THIRD_PARTY_LICENSES.txt`. All three are gitignored.
    The published package has no dependencies, so everything belongs in `devDependencies`.
- `apps/landing/` — Vike + SolidJS marketing/docs site (gittydocs docs under `content/` and
  `docs/`). Builds with Velite + Vike. The home page's playground renders `content/templates` in the
  browser (`src/utils/playground-api.ts`), with their variables read at build time by
  `vite/template-params.ts`. `public/playground/*.webp` are pictures of it, shown until it loads:
  retake them when the viewer's look changes.
  Lives at https://emailfn.taleon.workers.dev (Cloudflare Workers static assets); `apps/landing/deploy.sh --yes` deploys it, pushing doesn't.
- `_checks/` — multi-language fixture folders (`*-emails`) and
  `smoke-language-adapters.ts`, which renders root, nested, and broken fixtures plus the first code
  block of each convention page, PASSes installed runtimes, and SKIPs missing ones. Pass names to
  limit it (`… go php`). `_checks/csharp-emails`, `java-emails`, etc. rely on
  their runtimes being on `PATH`.
- `.crabcode/commands/generate-template-languages.ts` — generator that produces the
  `_checks/*-emails` fixtures from the TS starter templates in `apps/landing/content/templates`.
- `README.md` is the user-facing source of truth; `packages/emailfn/README.md` is a copy synced
  with `bun run sync-readme`.

Do not put generated output, `node_modules` or `.emailfn/` harnesses in commits.

## Commands

Run from the repo root:

```sh
bun install --frozen-lockfile   # install workspace dependencies (root bun.lock is committed)
bun test                        # runs packages/emailfn/test; `bun run test` also works
bun run build                   # builds the viewer and CLI, then the landing site
bun run dev                     # rebuild viewer on change + watcher for CLI server
bun run dev:landing             # landing/docs dev server
bun run _checks/smoke-language-adapters.ts  # PASS/SKIP adapter smoke check (installed runtimes)
bun run sync-readme             # copy root README.md → packages/emailfn/README.md
```

Package-level scripts:

- `bun run --filter emailfn build` — runs `scripts/build.ts`; `npm pack`
  and `npm publish` run it too. `build:vite` only rebuilds the viewer.
- `bun run --filter emailfn lint` / `lint:fix` — Biome check for the CLI package (currently
  clean; `lint:fix` applies safe formatting/import fixes). Do not run root `biome check .`:
  nested project configs make that error.
- `bun run --filter @emailfn/landing check` — builds Velite data (`.velite/`) then runs
  `tsc --noemit` against `apps/landing`.

CLI usage:

```sh
bun run packages/emailfn/src/cli.ts dev [--dir ./src/emails] [--port 3333] [--adapter <name>] [--open]
bun run packages/emailfn/src/cli.ts check [--dir ./src/emails] [--adapter <name>] [--json]
bun run packages/emailfn/src/cli.ts render <template> [--dir ./src/emails] [--props <json>] [--subject | --text | --json]
```

To get a real `emailfn` command, build, run `bun link` in `packages/emailfn`, then
`bun link emailfn`. It runs the built `lib/cli.js`, so build again after editing `src/`. Don't use `bun install --global .`: it fails with a dependency loop.

`--dir` defaults to `./src/emails`; `--adapter` is auto-detected from template extensions and
falls back to `ts`. Supported adapter names: `ts`, `js` (same adapter), `rust`, `dart`, `go`, `ruby`, `python`,
`java`, `csharp`, `php`, `blood`. `check` exits 1 on any render failure (and supports `--json`).

The server needs the built viewer in `packages/emailfn/dist/index.html`; run
`bun run --filter emailfn build` before running the CLI from source.

Agents learn emailfn from `emailfn` with no arguments (`core/help.ts`), so it must stay enough to go from
nothing to a checked template. Every command except `dev` exits by itself, never prompts, keeps results on
stdout and everything else on stderr, and says what to do next when it fails.

## Template & adapter conventions

Shared rules (details and per-language examples live in `apps/landing/content/docs/conventions/`):

- A template file exports/defines a render entrypoint that returns an HTML string (sync or
  async). Async render is supported by the viewer/server API contract: adapters return
  `Promise<RenderResult>` where
  `RenderResult = { html: string; contentType?: string; subject?: string; text?: string; errors? }`.
- TypeScript, JavaScript and Blood only: optional `subject` and `text` named exports, each a string or a function of the
  same props. When one throws, the HTML still renders and the error goes in `errors`; `check` fails.
- Nested folders are supported; template keys are slash-separated relative paths without the
  extension (e.g. `marketing/loyalcustomer`). Files/folders starting with `_` or `.` are
  partials/helpers and excluded from template lists (`_footer.ts`, `.emailfn/`, dotfiles).
- Param types: `string`, `number`, `boolean`. Literal unions add `options`. TypeScript, JavaScript and Blood add `list`,
  with `item` describing a scalar or `{ type: "object", fields }` whose fields are scalars. Other
  types are left out of the schema.
- Seeding lives twice, in `initialParamValues` (`core/runner.ts`) and `initialValues` (viewer's
  `variable-editor.tsx`). Change both.
- `default` holds literals only. A default the language must evaluate, or a nullable type, sets
  `optional: true` instead, and the param is omitted unless the user sets it.
- `@example` seeds the Variables panel and `emailfn check`; it is not applied at render time.
  `@default` is a real runtime fallback applied before rendering. Non-TS adapters express these
  via their documented comment/tag conventions (e.g. Python/PHP/Ruby `# emailfn: name @example`,
  Go struct tags, C#/Java/Dart/Rust doc comments, Dart constructor defaults).
- TypeScript: default-export function taking one props object typed by a `type`, `interface`, or
  inline object type in the same file. JSDoc first line becomes the field description; `?` marks optional.
  Imported local helpers are bundled on each render (`Bun.build`), so edits refresh previews.
- When `welcome.ts` and `welcome.js` share a folder, the first of the adapter's `extensions` wins and
  the CLI prints which file it ignored. `.d.ts` files are never templates.
- Generated-language adapters must implement the `EmailAdapter` interface:
  `name`, `extensions`, optional `extractParams(filePath)`, `render(dir, filename, params)`,
  and `scan(dir)`. Their harnesses receive params as JSON on stdin and must print
  `{"html": "..."}` to stdout (see `adapters/harness.ts`). Do not commit `.emailfn/` output.
- Blood: each file has its own `namespace`. `blood/index.ts` copies the template and the helpers it
  names into one package under `.emailfn/blood/`, with a `main` in the template's namespace that
  decodes JSON into structs of its own, so templates need no derives. The package keeps Blood's cache
  (about 80 MB), which is why edits rebuild in under a second. `subject` and `text` run with `render`,
  so a failure in one fails the render.
- Adapter params extraction must never throw for missing/malformed files unless rendering
  genuinely fails; `check` and the viewer rely on schemas being best-effort.

## Viewer/server API contract

Server binds `127.0.0.1` (default port 3333) and exposes:

- `GET /api/info` — adapter name, extensions, `canCreateTemplates`, and `starters`.
- `GET /api/templates` — file tree (`FileNode[]` from `adapter.scan`).
- `GET /api/params?template=<key>` — `ParamsSchema` (`{ [name]: { type, default?, example?, description?, optional?, options?, item? } }`).
- `GET|POST /api/render` — render a template. GET uses `?template=&other=query+params`;
  POST body is JSON `{ template, params }`. Response
  `{ html, contentType, subject?, text?, errors?: { subject?, text? } }` or `{ error }`.
- `GET /emails/<key>?params...` — legacy direct HTML render (used by the preview iframe).
- Cross-origin requests get a 403, so other websites cannot reach the local server.
- `POST /api/create` — works for every adapter; body `{ name, starter }`; validates new template
  key and writes from a starter (`welcome`, `otp`, `reset-password`, `blank` for TypeScript and JavaScript; `welcome` for the others). The file is `.js` when
  the name says so or every template in the folder is JavaScript.
- `POST /api/send-test` — renders and sends via a zero-config Ethereal test inbox; body
  `{ template, to?, subject?, params? }`; `subject` falls back to the template's own; returns message id and preview URL.
- WebSocket upgrades on the same server broadcast `reload` when watched files change
  (debounced ~60ms). `core/watch.ts` ignores dot-directories/dotfiles such as `.emailfn` and `.git`.

Viewer (`packages/emailfn/viewer/src/`) is a SolidJS SPA: template sidebar with search and
keyboard navigation, desktop/mobile preview frames, light/dark email (the `color-scheme` of the iframe element, separate
from the viewer theme), subject line, HTML and plain-text views, variables editor seeded
from schema, persisted UI state (selected template in URL, panel/device prefs), and reload on
WebSocket `reload`. Keep accessibility and API contract behavior covered by
`packages/emailfn/test/server.test.ts` and `test/core.test.ts`.

## Gotchas

- **Fresh bundle per render**: `core/moduleCache.ts` re-bundles the template entry with
  `Bun.build` into a temp dir on every render (unique import URL) so imported helpers are not
  cached stale. Don't "optimize" this into a permanent module cache without handling helper edits.
- **Chokidar dot-dir noise**: watcher must ignore paths with dot segments (`isIgnoredWatchPath`);
  `.emailfn/` harness files are written during every render/check and must never trigger reloads.
- **Viewer dist must exist before `dev`**: `server.ts` looks for `dist/index.html` next to the
  source. From a fresh checkout run a viewer build before starting the CLI.
- **`.emailfn/` harnesses**: generated-language adapters create temp files inside the template
  directory and add `.emailfn/` to its `.gitignore`. Always clean up temp harness dirs
  (especially on errors) and never commit them.
- **Rust/Go/Java/C# renders are slow**: adapters may serialize renders per directory and compile
  harnesses; CI treats the multi-language smoke check as informational/non-blocking.
- **Check exits nonzero on failures**: `emailfn check` is intended for scripts; parse `--json`
  output for machine reporting instead of scraping text.

## Releasing

Only `emailfn` is released; `@emailfn/landing` and the root are ignored (`.changeset/config.json`).

- A user-facing change to the package needs a changeset: `bun run changeset` (or `bun run changeset -m "feat: ..." --patch emailfn`).
  Site, docs and CI changes don't. Default to patch; breaking changes are minor before 1.0.
- `.github/workflows/release.yml` runs on every push to `main`. With changesets pending it opens or updates the
  "Version Packages" PR; merging that publishes. With none, and the version already on npm, it does nothing.
- Never run `npm publish` or bump `version` by hand. npm trusts `release.yml` by its filename (Trusted Publisher),
  so there is no npm token. Don't rename the file.
- GitHub doesn't run CI on the version PR, because a bot opens it. The release tests again before publishing.
- Changesets tags releases `emailfn@x.y.z`. Only the first one, `v0.1.0`, was tagged by hand.
- `format` is `false` in the Changesets config because running Biome from the root fails here.

## Style & contribution notes

- TypeScript, ESM, strict mode; package code uses relative imports between local modules.
- Formatting/linting is Biome (`biome.json` at root, per-package configs). Match surrounding
  style and run `bun run --filter emailfn lint` (and `bun run --filter @emailfn/landing check`)
  before shipping; avoid adding new lint disable comments unless unavoidable.
- Keep tests hermetic: use temp dirs and `startServer(..., { viewerDistPath })` over fixed ports.
- Commit messages: Conventional Commits (`feat:`, `fix:`, `docs:`, `chore:`). No AI/agent
  attribution trailers or generated-with lines. Ship changes as the `Blankeos` GitHub identity.
- When changing user-facing behavior or CLI flags, update `README.md` and run `bun run sync-readme`
  so `packages/emailfn/README.md` stays identical.
