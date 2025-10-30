# EmailMaker

A monorepo containing EmailMaker CLI and landing page.

## Packages

- `packages/emailmaker-cli`: The CLI tool for developing email templates.
- `apps/landing`: The marketing and documentation site.

## Development

Install dependencies:

```bash
bun install
```

Run CLI in dev mode:

```bash
bun run dev
```

Build all:

```bash
bun run build
```

Preview landing:

```bash
bun run start
```

**EmailMaker** (name TBD) is a modern email development toolkit that provides a React Email-like editor experience without requiring any additional dependencies beyond the CLI itself. Unlike other email frameworks, it uses plain HTML instead of JSX, Svelte, Vue, or other DSLs - you simply write JavaScript functions that return strings to create your email templates.

While this approach may be more challenging than using React components, it's designed to work seamlessly with AI assistance for email creation. The tool can be launched with a simple command:

```
emailmaker dev --dir emails
```

This provides the same local development experience you'd expect from React Email, including live reloading and preview capabilities. The monorepo structure contains both the CLI tool for email template development and a landing page application for marketing and documentation purposes.
