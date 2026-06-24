# How to test Emailfn locally

## Make the real `emailfn` command point at local source

Use Bun's local package linking. This gives you a real `emailfn` command without publishing or manually symlinking.

From the package directory:

```bash
cd /Users/carlo/Desktop/Projects/email-thing/packages/emailfn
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
```

The local `emailfn` command runs `packages/emailfn/src/cli.ts`, so source edits are picked up without rebuilding the compiled binary.

## Test the fixture folders

From inside the repo root:

```bash
emailfn dev --adapter rust --dir _checks/rust-emails
emailfn dev --adapter dart --dir _checks/dart-emails
emailfn dev --adapter go --dir _checks/go-emails
emailfn dev --adapter ruby --dir _checks/ruby-emails
emailfn dev --adapter python --dir _checks/python-emails
```

Or from anywhere, use absolute paths:

```bash
emailfn dev --adapter rust --dir /Users/carlo/Desktop/Projects/email-thing/_checks/rust-emails
```

Then open:

```txt
http://localhost:3333
```

If port `3333` is busy:

```bash
emailfn dev --adapter rust --dir _checks/rust-emails --port 3334
```

## One-off command without linking

If you do not want to install/link anything:

```bash
bun run packages/emailfn/src/cli.ts dev --adapter rust --dir _checks/rust-emails
```

## Run the smoke check

This renders the `welcome` template in every `_checks/*-emails` fixture and skips runtimes that are not installed:

```bash
bun run _checks/smoke-language-adapters.ts
```

## Build the standalone binary

This creates `packages/emailfn/emailfn` as a compiled binary snapshot:

```bash
bun run --filter emailfn build
```

Run it directly:

```bash
./packages/emailfn/emailfn dev --adapter rust --dir _checks/rust-emails
```

Use this for testing the packaged binary. For regular dev, prefer `bun link` above because it runs local source.

## About `bun install --global .`

Do not use this here right now:

```bash
bun install --global .
```

It currently errors with a dependency loop for this workspace/package setup. Use `bun link` instead.

## Required toolchains

Install the runtime/toolchain for whichever adapter you test:

- Rust: `cargo`
- Dart: `dart`
- Go: `go`
- Ruby: `ruby`
- Python: `python3`
