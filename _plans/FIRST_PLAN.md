# Emailfn — First Plan

## Vision

**Emailfn** is a language-agnostic CLI for building email templates. The core idea: emails are plain functions that return HTML strings. No JSX, no DSL, no framework lock-in. Just functions.

AI can write these trivially. You preview them instantly. You ship them.

## Architecture

```
emailfn/
├── adapters/           # Language adapters (each is a separate package)
│   ├── ts/            # TypeScript adapter
│   └── rust/          # Rust adapter (compile to WASM)
├── core/              # Shared CLI core (server, file watcher, HMR)
├── viewer/            # Frontend preview app (SolidJS SPA)
└── ...
```

### Core (shared)

- HTTP + WebSocket server (Bun)
- File tree scanner
- Static file serving (viewer SPA)
- HMR via WebSocket reloads

### Adapter: TypeScript

- Runtime: Bun (native TS execution)
- Entry: scans `*.ts` / `*.js` files in `./emails` dir
- Rendering: dynamic `import()` with cache busting
- Params: query string → typed params passed to default export function
- Currently the only fully working adapter

### Adapter: Rust

- Runtime: WebAssembly (compiled via `wasm-pack`)
- Entry: scans `*.wasm` files in `./emails` dir
- Rendering: each WASM module exports a `render(params: &str) -> String` function
- Params: JSON-encoded query string passed as string to WASM render function
- Build step: `emailfn build` compiles Rust templates to WASM

## CLI Usage

```bash
# Dev mode (default adapter = ts)
emailfn dev                       # scans ./emails for .ts/.js files
emailfn dev --dir ./my-emails     # custom directory
emailfn dev --adapter rust        # use Rust adapter (scans .wasm files)

# Build (for non-TS adapters)
emailfn build --adapter rust      # compile Rust templates to WASM
```

## File Structure (post-refactor)

```
packages/emailfn/
├── package.json
├── tsconfig.json
├── README.md
├── src/
│   ├── cli.ts                    # Entry point: arg parsing, adapter selection
│   ├── server.ts                 # HTTP + WebSocket server (core)
│   ├── types.ts                  # Shared types
│   ├── core/
│   │   ├── fileTree.ts           # File scanner (extracted from server.ts)
│   │   └── staticServe.ts        # Static file serving (extracted from server.ts)
│   └── adapters/
│       ├── ts/
│       │   └── index.ts          # TS adapter: loadModule, params parsing
│       └── rust/
│           └── index.ts          # Rust/WASM adapter (stub for now)
├── adapter-ts/                   # TS adapter package (future split)
├── adapter-rust/                 # Rust adapter package (future split)
├── viewer/                       # Frontend (SolidJS SPA, unchanged)
├── emails/                       # Example templates
│   ├── welcome.ts
│   ├── weirdo.ts
│   ├── footer.ts
│   └── ...
└── dist/                         # Build output
```

## Why Not React Email?

| Concern | Emailfn | React Email |
|---------|---------|-------------|
| Dependencies | Zero (just functions) | React, JSX, email libs |
| AI-friendly | "Write a function returning HTML" | Needs JSX knowledge |
| Language support | TS, Rust, more coming | JS/TS only |
| Bundle size | ~5MB CLI binary | Heavy node_modules |
| Learning curve | 5 minutes | Need React knowledge |

## Roadmap

- [x] TypeScript adapter (exists, needs refactor)
- [ ] Rust/WASM adapter
- [ ] `emailfn build` command for non-TS adapters
- [ ] Adapter discovery (plugin-like, scan adapters dir)
- [ ] Python adapter
- [ ] Go adapter
