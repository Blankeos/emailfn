# How to test Emailfn locally

All commands below assume the repo is checked out at `~/Desktop/Projects/emailfn` (substitute
your own clone path where needed).

## Install and run the checks

From the repo root:

```bash
cd ~/Desktop/Projects/emailfn
bun install --frozen-lockfile
bun test
bun run build
bun run _checks/smoke-language-adapters.ts
```

- `bun install --frozen-lockfile` installs the workspace dependencies from the committed
  `bun.lock` (root, `packages/emailfn`, and `apps/landing` lockfiles are all committed).
- `bun test` runs the `packages/emailfn/test` suite with `bun:test`.
- `bun run build` builds the viewer, the compiled `packages/emailfn/emailfn` binary, and the
  landing/docs site.
- The smoke check renders `welcome` in every `_checks/*-emails` fixture, prints `PASS <adapter>`
  for runtimes found on `PATH`, and `SKIP <adapter>: <command> not found` for the rest. It exits
  non-zero if an installed runtime fails to render.

## Check every template from the CLI

Against the bundled examples (no runtime toolchain needed beyond Bun):

```bash
bun run packages/emailfn/src/cli.ts check --dir packages/emailfn/emails
./packages/emailfn/emailfn check --dir packages/emailfn/emails
```

`check` renders each template once using `@example` / `@default` seeds, exits `1` if any
template fails, and supports `--json` for machine-readable output.

## Make the real `emailfn` command point at local source

Use Bun's local package linking. This gives you a real `emailfn` command without publishing or
manually symlinking.

From the package directory:

```bash
cd ~/Desktop/Projects/emailfn/packages/emailfn
bun link
```

Then link that package globally:

```bash
bun link emailfn
```

Now check that the command exists:

```bash
which emailfn
emailfn dev --help
emailfn check --help
```

The linked `emailfn` command runs `packages/emailfn/src/cli.ts`, so CLI/source edits are picked
up without rebuilding the compiled binary. The server still serves the built viewer from
`packages/emailfn/dist/`, so build the viewer once after a fresh checkout:

```bash
cd ~/Desktop/Projects/emailfn
bun run --filter emailfn build:vite
```

For regular development you can also skip linking and use:

```bash
bun run dev                                     # rebuild viewer + CLI watcher from repo root
bun run packages/emailfn/src/cli.ts dev         # run the CLI directly
```

## Test the fixture folders

From inside the repo root:

```bash
emailfn dev --dir _checks/typescript-emails
emailfn dev --adapter rust --dir _checks/rust-emails
emailfn dev --adapter dart --dir _checks/dart-emails
emailfn dev --adapter go --dir _checks/go-emails
emailfn dev --adapter ruby --dir _checks/ruby-emails
emailfn dev --adapter python --dir _checks/python-emails
emailfn dev --adapter java --dir _checks/java-emails
emailfn dev --adapter csharp --dir _checks/csharp-emails
emailfn dev --adapter php --dir _checks/php-emails
```

`--adapter` is auto-detected when a directory contains templates for exactly one language; pass
it explicitly when in doubt. Or from anywhere, use absolute paths:

```bash
emailfn dev --dir ~/Desktop/Projects/emailfn/_checks/rust-emails
```

Then open:

```txt
http://localhost:3333
```

If port `3333` is busy:

```bash
emailfn dev --dir _checks/rust-emails --port 3334
```

`emailfn dev --open` (or `-o`) opens the preview URL in your default browser.

## Check a fixture folder without the viewer

```bash
bun run packages/emailfn/src/cli.ts check --dir _checks/ruby-emails --adapter ruby
```

## One-off command without linking

If you do not want to install/link anything:

```bash
bun run packages/emailfn/src/cli.ts dev --dir _checks/rust-emails
```

## Build the standalone binary

This creates `packages/emailfn/emailfn` as a compiled binary snapshot:

```bash
bun run --filter emailfn build
```

Run it directly:

```bash
./packages/emailfn/emailfn dev --dir _checks/rust-emails
./packages/emailfn/emailfn check --dir packages/emailfn/emails
```

Use this for testing the packaged binary. For regular dev, prefer `bun link` above because it
runs local source. The binary is large and gitignored; don't commit it.

## About `bun install --global .`

Do not use this here right now:

```bash
bun install --global .
```

It currently errors with a dependency loop for this workspace/package setup. Use `bun link`
instead.

## Required toolchains

Install the runtime/toolchain for whichever adapter you test:

- Rust: `cargo`
- Dart: `dart`
- Go: `go`
- Ruby: `ruby`
- Python: `python3`
- Java: `javac` / `java`
- C#: `dotnet`
- PHP: `php`

The TypeScript adapter only needs Bun. Generated-language adapters write temporary harnesses
under `<template dir>/.emailfn/` (gitignored) and clean them up after rendering.
