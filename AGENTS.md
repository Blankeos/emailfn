# EmailMaker AGENTS.md

## Build/Lint/Test Commands

- Build all: `bun run build`
- Dev mode: `bun run dev`
- Preview: `bun run start`
- CLI: `emailmaker dev [--dir ./emails]` (defaults to ./emails)
- No linting or testing setup found

## Architecture

Monorepo using Bun + Turbo with workspaces in apps/_ and packages/_.

- `apps/landing`: Astro marketing/documentation site
- `packages/emailmaker-cli`: CLI tool with Bun HTTP/WebSocket server + Alpine.js frontend for email template development
- `emails/`: Directory containing email templates as TS/JS functions returning HTML strings
- Local dev server at localhost:3333 with hot reload and dependency watching

## Code Style

- TypeScript with strict mode enabled, ESNext target, module preserve
- Use ES modules and top-level await
- Email templates: default export functions returning HTML strings (sync or async)
- Alpine.js frontend for lightweight reactivity and navigation
- Error handling: try/catch with descriptive error messages
- Naming: camelCase for variables/functions, PascalCase for components
- Imports: relative paths for local files, package names for dependencies
- Tech stack: Bun runtime, Alpine.js + Tailwind (optional), WebSocket for HMR
