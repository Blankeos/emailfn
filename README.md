# 📧 emailfn

**💡 Idea: Emails should just be functions that return HTML strings.**

`emailfn` is a tiny dev CLI for email live previews for any language—no React Email, no framework. Same convention whether you're on Svelte, Solid, Vue, or anything else: write functions, ship strings, use whatever mailer you already have.

## Why use it

- [x] **Plain functions** — default export returns HTML; your stack stays boring on purpose.
- [x] **Live preview** — nested file tree, search (`/` or `⌘K`), variables from `*Props` types + `@default`/`@example` JSDoc, and WebSocket reload that also picks up imported helpers.
- [x] **Preview tools** — desktop and mobile frames, HTML source with line numbers and copy/download, deep links (`?template=…`, plus a copy-link button), manual refresh (`R`), and one-click template starters (TypeScript).
- [x] **Test in a real inbox** — one-click Ethereal sends from the viewer (zero SMTP setup for dev).
- [x] **AI-friendly** — small files, obvious contract; coding agents can write templates without learning a mail framework.
- [x] **No config file** — `emailfn dev --dir …` and you're done.
- [x] **Bun-native** — runs `.ts` templates directly; optional compiled `emailfn` binary for a single portable executable.

## Installation

```sh
brew install blankeos/tap/emailfn       # Homebrew (macOS/Linux)
npm install -g emailfn                  # or npm
bun install -g emailfn                  # or bun
```

## Usage

1. Put templates under a folder (default `./src/emails`):

```sh
emailfn dev # --dir ./src/emails
# Visit → http://localhost:3333
```

2. Define a template — props type in the **same file**, top-level fields only:

```typescript
export type WelcomeEmailProps = {
  /**
   * The recipient's first name.
   * @example "Friend"
   */
  firstName: string;

  /** @default "https://example.com" */
  actionUrl: string;
};

export default function welcome(params: WelcomeEmailProps) {
  return `<h1>Welcome, ${params.firstName}!</h1><a href="${params.actionUrl}">Open</a>`;
}
```

Fields without `@default` are still editable; `@example` seeds the preview and `@default` is applied at render time. The first JSDoc line becomes help text under the input in the Variables panel.

3. Use the viewer — pick or search a template, tweak variables, flip between desktop/mobile and preview/HTML (with line numbers), copy or download the rendered HTML, press `R` to refresh, and send a test email when you need a real inbox check. Use **New template** (TypeScript adapter) to start from a Welcome, Verification code, Password reset, or Blank starter.

> Saving any template or shared helper reloads the preview automatically. The selected template is kept in the URL, so refreshing the page returns to the same email. On narrow screens the sidebar opens as a dismissible drawer, and failed renders show a **Retry** button.

### Shared helpers and partials

Import local helpers and npm packages as normal. Templates are bundled on each render, so editing a helper refreshes the preview too. Prefix helper files or folders with `_` to keep them out of the template list:

```typescript
// emails/_footer.ts
export default function footer() {
  return `<footer>Sent by Acme</footer>`;
}

// emails/marketing/launch.ts
import footer from "../_footer";

export default function launch() {
  return `<main><h1>We're live</h1></main>${footer()}`;
}
```

Templates in nested folders are addressed by their relative key (`marketing/launch`). Dotfiles and `_`-prefixed files/folders are treated as partials, not templates.

## CLI

```sh
emailfn dev   [--dir ./src/emails] [--port 3333] [--adapter ts|rust|python|go|ruby|dart|java|csharp|php] [--open]
emailfn check [--dir ./src/emails] [--adapter ts|rust|python|go|ruby|dart|java|csharp|php] [--json]
emailfn -V
```

- `--dir` defaults to `./src/emails`; `--adapter` is auto-detected when omitted (falling back to `ts`).
- `emailfn dev --open` (or `-o`) opens the preview URL in your default browser once the server is ready. The dev server binds to `127.0.0.1` and prints the URL it is running on.
- `emailfn check` renders every template once using `@example`/`@default` seeds and exits `1` if any fail. `--json` prints a machine-readable report (`ok`, `dir`, `adapter`, `templates`, `summary`).
- Existing templates in nested folders work; dotfiles and `_`-prefixed files/folders are partials, not templates. Missing directories and busy ports exit with a short message.

In the viewer:

| Shortcut | Action |
|----------|--------|
| `/` or `⌘K` / `Ctrl+K` | Focus template search |
| `↑` / `↓` / `Home` / `End` | Move focus through sidebar rows |
| `←` / `→` | Collapse / expand a focused folder |
| `Enter` in search | Select the matching (or first) template |
| `Esc` | Clear search / return focus to sidebar / close mobile drawer or dialog |
| `R` | Refresh templates and preview (ignored while typing) |
| Drag, `↑`/`↓`, or `Home`/`End` on the panel separator | Resize the Variables panel |

## Development

```sh
bun install
bun test                 # core + server + HMR tests
bun run build            # viewer, compiled binary, and landing docs
bun run dev              # rebuild viewer + CLI watcher
bun run dev:landing      # landing/docs site
```

The landing site and docs live in `apps/landing`; the CLI + viewer live in `packages/emailfn`.

## 📁 Languages supported

Same idea everywhere: a function (or module) that returns an HTML string. Use `--adapter` when your templates aren’t TypeScript.

- [x] 💙 **TypeScript** — default; Bun runs `.ts` directly, `*Props` + `@default`/`@example` power the variable editor, helpers live-reload (Most-supported)
- [x] 🦀 **Rust** — `.rs` templates via generated harness (Note: slower preview usually)
- [x] 🐍 **Python** — `.py` templates via generated harness
- [x] 🐹 **Go** — `.go` templates via generated harness
- [x] 💎 **Ruby** — `.rb` templates via generated harness
- [x] 🎯 **Dart** — `.dart` templates via generated harness
- [x] ☕ **Java** — `.java` templates via generated harness
- [x] 🟣 **C#** — `.cs` templates via generated harness
- [x] 🐘 **PHP** — `.php` templates via generated harness

> More? Open an issue or PR for another adapter.
>
> Note: languages other than `.ts` are slightly convention-based, so if you do anything fancier than expected inside those files, live-preview might not work.

## Acknowledgements

Biggest acknowledgement to [react-email](https://github.com/resend/react-email). Emailfn is just the simpler, smaller-scoped, multi-language version of their CLI.

## License

MIT.
