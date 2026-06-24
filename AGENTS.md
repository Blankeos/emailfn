# Emailfn AGENTS.md

## Build/Lint/Test Commands

- Build all: `bun run build`
- Dev mode: `bun run dev`
- Preview: `bun run start`
- CLI: `emailfn dev [--dir ./emails] [--adapter ts|rust]` (defaults to ./emails, ts adapter)
- No linting or testing setup found

## Architecture

Monorepo using Bun + Turbo with workspaces in apps/_ and packages/_.

- `apps/landing`: Vike marketing/documentation site
- `packages/emailfn`: CLI tool with Bun HTTP/WebSocket server + SolidJS viewer for email template development
  - `src/adapters/ts/`: TypeScript adapter (loads .ts/.js modules dynamically)
  - `src/adapters/rust/`: Rust/WASM adapter (stub, compiles to WASM)
  - `src/core/`: Shared utilities (file tree scanning, static serving)
  - `viewer/`: The preview app made with SolidJS + Vite.

## Code Style

- TypeScript with strict mode enabled, ESNext target, module preserve
- Use ES modules and top-level await
- Email templates: default export functions returning HTML strings (sync or async)
- Alpine.js frontend for lightweight reactivity and navigation
- Error handling: try/catch with descriptive error messages
- Naming: camelCase for variables/functions, PascalCase for components
- Imports: relative paths for local files, package names for dependencies
- Tech stack: Bun runtime, Alpine.js + Tailwind (optional), WebSocket for HMR

## Adapter Interface

Each language adapter must implement:

```typescript
interface EmailAdapter {
  name: "ts" | "rust";
  extensions: string[];
  render(
    dir: string,
    filename: string,
    params: Record<string, unknown>,
  ): Promise<RenderResult>;
  scan(dir: string): FileNode[];
}
```

For components check /Users/carlo/Desktop/Projects/solid-launch for good components for landing or the viewer.
