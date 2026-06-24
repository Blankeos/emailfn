# Emailfn

![emailfn](https://img.shields.io/badge/emailfn-fn-brightgreen)

A language-agnostic CLI for building email templates with plain functions.

## Philosophy

Emails are just functions that return HTML. No JSX, no DSL, no framework lock-in. Just functions.

```typescript
// emails/welcome.ts
export default function () {
  return `<h1>Welcome!</h1>`
}
```

AI can write these trivially. You preview them instantly. You ship them.

## Supported Languages

| Language | Status | Runtime |
|----------|--------|---------|
| TypeScript | ✅ Working | Bun (native) |
| Rust | 🔜 Coming | WASM |

## CLI

```bash
# Dev mode (TypeScript adapter)
emailfn dev                     # scans ./emails for .ts/.js files
emailfn dev --dir ./my-emails
emailfn dev --adapter ts

# Rust (future)
emailfn dev --adapter rust      # scans .wasm files
emailfn build --adapter rust    # compile Rust templates to WASM
```

## Quick Start

```bash
bun add -g @emailfn/cli
```

Create `./emails/welcome.ts`:

```typescript
export default function() {
  return `
    <html>
      <body>
        <h1>Welcome!</h1>
      </body>
    </html>
  `;
}
```

Run:

```bash
emailfn dev
```

Open http://localhost:3333

## Packages

- `packages/emailfn`: The CLI tool (this package)
  - `src/adapters/ts/`: TypeScript adapter
  - `src/adapters/rust/`: Rust/WASM adapter (stub)
  - `viewer/`: Preview SPA (SolidJS)
- `apps/landing`: Marketing and documentation site

## Development

```bash
bun install
bun run dev           # CLI dev mode
bun run build         # Build all
```
