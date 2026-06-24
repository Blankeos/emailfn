# Emailfn

A monorepo containing the Emailfn CLI and landing page.

Email templates are plain functions that return HTML strings. No JSX, no DSL, no framework lock-in.

## Packages

- `packages/emailfn`: The CLI tool for developing email templates (supports TS + Rust adapters)
- `apps/landing`: Marketing and documentation site

## Development

```bash
bun install
bun run dev            # CLI dev mode
bun run build          # Build all
```
