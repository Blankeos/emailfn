# Emailfn

A CLI for building email templates with plain TypeScript functions.

## Philosophy

Emails are just functions that return HTML. No JSX, no DSL, no framework lock-in. Just functions.

AI can write these trivially. You preview them instantly. You ship them.

## Supported Languages

| Language | Status | Runtime |
|----------|--------|---------|
| TypeScript | ✅ Working | Bun |
| Rust | ❌ Out of scope for now | WASM compilation is hard; revisit later |

## CLI

```bash
emailfn dev                       # scans ./src/emails for .ts files
emailfn dev --dir ./my-emails     # custom template directory
emailfn dev --port 3334
emailfn build                     # TypeScript templates do not need a build step
```

There is no config file and no `--adapter` flag in v1.

## Template Contract

Create `./src/emails/welcome.ts`:

```typescript
export type WelcomeEmailProps = {
  /** @default "Friend" */
  firstName: string
  /** @default false */
  newUser: boolean
}

export default function(params: WelcomeEmailProps) {
  return `<h1>Welcome, ${params.firstName}!</h1>`
}
```

Rules:

- Default export = template function.
- Exported `type` ending in `Props` = variable editor schema.
- Use `@default` JSDoc tags for variable defaults.
- Top-level params only; nested objects are not supported in v1.
- Cross-file types are not supported; keep the props type in the same template file.
- Only `.ts` templates are scanned.

Run:

```bash
emailfn dev
```

Open http://localhost:3333

## Packages

- `packages/emailfn`: CLI tool
  - `src/adapters/ts/`: TypeScript adapter
  - `viewer/`: Preview SPA (SolidJS)
- `apps/landing`: Marketing and documentation site

## Development

```bash
bun install
bun run dev           # CLI dev mode
bun run build         # Build all
```
