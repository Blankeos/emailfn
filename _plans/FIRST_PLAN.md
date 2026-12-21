# Emailfn — First Plan

> **Historical v1 design record.** This captures the original TypeScript-only concept. The repo
> is now a Bun workspace monorepo with nine adapters (TypeScript, Rust, Dart, Go, Ruby, Python,
> Java, C#, PHP), `emailfn check`, a compiled CLI binary, a SolidJS viewer, and the
> `apps/landing` docs site. See `README.md` and `AGENTS.md` for current commands, layout, and
> contracts; the template conventions below still describe the TypeScript adapter.

## Vision

**Emailfn** is a CLI for building email templates. The core idea: emails are plain functions that return HTML strings. No JSX, no DSL, no framework lock-in. Just functions.

AI can write these trivially. You preview them instantly. You ship them.

## CLI Usage

```bash
emailfn dev                       # scans ./src/emails/ for .ts/.js files
emailfn dev --dir ./my-emails     # custom directory
```

## Template Contract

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

### Rules

1. **Default export** = the email template function (must take a single params object)
2. **Exported `type`** (not `interface`) matching `*Props` = the variable schema
3. `@default` JSDoc tag on each field = default value in the variable editor
4. Params are **flattened top-level only** (no nesting in v1)
5. No default value = renders with `undefined`/empty string
6. Cross-file types not supported — keep the props type in the same file
7. Only `.ts` files are scanned (not `.js`)

### Why `type` not `interface`

`type` is unambiguous to extract with ts-morph. `interface` can be merged/declared across files, which complicates parsing.

## UX Flow

1. `emailfn dev` scans `./src/emails/` (or `--dir`), starts dev server
2. User opens the URL — sees a polished two-panel UI
3. **Left panel**: folder tree of email templates
4. **Right panel top**: email preview (desktop/mobile/responsive toggle)
5. **Right panel footer**: collapsible + resizable variable editor
   - Loads schema from `/api/params?template=welcome`
   - Renders inputs for each param with defaults from `@default`
   - Changing a param immediately re-fetches the rendered HTML
6. **File saves** trigger WebSocket HMR → reload the file tree + iframe preview
7. **Errors**: syntax/runtime errors show as a toast notification (using Solid Sonner)

## API Endpoints

| Endpoint | Returns |
|----------|---------|
| `/api/templates` | File tree |
| `/api/params?template=welcome` | `{ firstName: { type: "string", default: "Friend" }, newUser: { type: "boolean", default: false } }` |
| `/emails/welcome?firstName=Carlo` | Rendered HTML |

## Supported Languages

At the time of this plan only TypeScript was implemented and Rust was deferred (WASM
compilation was the original concern, but the shipped adapter uses a generated Cargo harness
instead). All nine adapters listed in `README.md` and `AGENTS.md` are now implemented; see
`apps/landing/content/docs/conventions/` for each language's template convention.

## File Structure

```
packages/emailfn/
├── src/
│   ├── cli.ts                    # Entry point
│   ├── server.ts                 # HTTP + WebSocket server
│   ├── types.ts                  # Shared types
│   ├── core/
│   │   ├── fileTree.ts
│   │   ├── staticServe.ts
│   │   └── moduleCache.ts
│   └── adapters/
│       └── ts/
│           ├── index.ts          # TS adapter (load, render)
│           └── params.ts         # ts-morph: extract type schema from file
├── viewer/                       # SolidJS SPA
├── emails/                       # Example templates
└── dist/
```

## Design Decisions (from grill session)

1. Default dir: `./src/emails/`
2. Zero config files — pure convention-based
3. Exported `type` (not `interface`) for props schema — keeps parsing simple
4. Cross-file types not supported
5. `@default` JSDoc tag for defaults
6. Flattened top-level params only (no deep nesting)
7. Variable editor = footer of right panel, collapsible + resizable
8. Params change → re-fetch HTML via API
9. File saves → WebSocket HMR → refresh preview + tree
10. Errors → Solid Sonner toast
11. No `.js` file scanning, only `.ts`
