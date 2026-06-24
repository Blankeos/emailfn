# How to test Emailfn locally

## Best dev setup: install the local package globally with Bun

From the package directory:

```bash
cd /Users/carlo/Desktop/Projects/email-thing/packages/emailfn
bun link
```

Then from anywhere:

```bash
bun link @emailfn/cli
```

Now the `emailfn` command should resolve to your local package:

```bash
which emailfn
emailfn dev --adapter rust --dir /Users/carlo/Desktop/Projects/email-thing/_checks/rust-emails
```

From inside the repo root, you can use relative fixture paths:

```bash
emailfn dev --adapter rust --dir _checks/rust-emails
emailfn dev --adapter dart --dir _checks/dart-emails
emailfn dev --adapter go --dir _checks/go-emails
emailfn dev --adapter ruby --dir _checks/ruby-emails
emailfn dev --adapter python --dir _checks/python-emails
```

Then open:

```txt
http://localhost:3333
```

If port `3333` is busy:

```bash
emailfn dev --adapter rust --dir _checks/rust-emails --port 3334
```

## Important: rebuild after CLI source edits

The package `bin` points at the compiled binary:

```txt
packages/emailfn/emailfn
```

So after editing CLI source, rebuild before testing through the global `emailfn` command:

```bash
cd /Users/carlo/Desktop/Projects/email-thing
bun run --filter @emailfn/cli build
```

## One-off command without global install

If you want to run source directly without linking/installing:

```bash
bun run packages/emailfn/src/cli.ts dev --adapter rust --dir _checks/rust-emails
```

## Run the smoke check

This renders the `welcome` template in every `_checks/*-emails` fixture and skips runtimes that are not installed:

```bash
bun run _checks/smoke-language-adapters.ts
```

## Alternative: install globally from the local package path

You can also try Bun's global install from the local package directory:

```bash
cd /Users/carlo/Desktop/Projects/email-thing/packages/emailfn
bun install --global .
```

Then test:

```bash
emailfn dev --adapter rust --dir /Users/carlo/Desktop/Projects/email-thing/_checks/rust-emails
```

If that does not expose `emailfn`, use the `bun link` workflow above.

## Required toolchains

Install the runtime/toolchain for whichever adapter you test:

- Rust: `cargo`
- Dart: `dart`
- Go: `go`
- Ruby: `ruby`
- Python: `python3`
