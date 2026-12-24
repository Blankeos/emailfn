# 📧 emailfn

**💡 Idea: Emails should just be functions that return HTML strings.**

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="https://raw.githubusercontent.com/Blankeos/emailfn/main/.github/assets/viewer-dark.png">
  <img src="https://raw.githubusercontent.com/Blankeos/emailfn/main/.github/assets/viewer-light.png" width="1280" alt="The emailfn viewer: templates on the left, an order receipt in the middle, and its variables on the right">
</picture>

`emailfn` is a tiny dev CLI for email live previews for any language—no React Email, no framework. Same convention whether you're on Svelte, Solid, Vue, or anything else: write functions, ship strings, use whatever mailer you already have.

## Why use it

- [x] **Plain functions** — default export returns HTML; your stack stays boring on purpose.
- [x] **Live preview** — nested file tree, search (`/` or `⌘K`), variables from your types, and reload on save that also picks up helpers.
- [x] **Preview tools** — desktop and mobile frames, the email in light or dark mode, its subject and plain text, HTML source with copy/download, deep links (`?template=…`, plus a copy-link button), manual refresh (`R`), and one-click template starters.
- [x] **Send a test** — one click sends to a temporary [Ethereal](https://ethereal.email) inbox you open in the browser. No SMTP setup, and nothing reaches a real address.
- [x] **AI-friendly** — small files, obvious contract; coding agents can write templates without learning a mail framework.
- [x] **No config file** — `emailfn dev --dir …` and you're done.
- [x] **Bun-native** — runs `.ts` templates directly, with no build step.

## Installation

```sh
bun install -g emailfn                  # or: npm install -g emailfn
```

emailfn runs on [Bun](https://bun.sh), so you need Bun installed even if you install with npm. Your own app doesn't have to use it.

## Usage

1. Create a starter template and preview it:

```sh
emailfn init         # --adapter python, go, rust, ruby, php, java, csharp, dart
emailfn dev --open   # http://localhost:3333
```

2. Write your own — props type in the **same file**:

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

Fields without `@default` are still editable; `@example` seeds the preview and `@default` is applied at render time. The first JSDoc line becomes help text under the input, `"free" | "pro"` becomes a dropdown, and optional fields can be left "Not set". In TypeScript, lists work too: `string[]`, or a list of objects like `{ name: string; price: number }[]`, with `@example [{ name: "Beans", price: 12 }]`.

A TypeScript template can also export its subject and plain-text version. Both are optional, take the same props, and show up in the viewer:

```typescript
export const subject = (params: WelcomeEmailProps) => `Welcome, ${params.firstName}`;
export const text = (params: WelcomeEmailProps) => `Open your account: ${params.actionUrl}`;
```

3. Use the viewer — pick or search a template, tweak variables, flip between desktop and mobile, light and dark, and preview, HTML and plain text, copy or download the source, press `R` to refresh, and send a test to a temporary inbox. Use **New template** to add another email without leaving the viewer.

<img src="https://raw.githubusercontent.com/Blankeos/emailfn/main/.github/assets/viewer-mobile.png" width="1280" alt="The same receipt at phone width, with the status changed to shipped and a gift note added">

> Saving any template or shared helper reloads the preview automatically. The selected template is kept in the URL, so refreshing the page returns to the same email. On narrow screens the sidebar opens as a dismissible drawer, and failed renders show the file and line that broke.

### Shared helpers and partials

Import local helpers and packages as normal. Editing a helper refreshes the preview too. Prefix helper files or folders with `_` to keep them out of the template list:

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

Templates in nested folders are addressed by their relative key (`marketing/launch`). Dotfiles and `_`-prefixed files/folders are treated as partials, not templates. Nested folders and `_` helpers work in all nine languages.

## CLI

```sh
emailfn init  [--dir ./src/emails] [--adapter ts|rust|python|go|ruby|dart|java|csharp|php]
emailfn dev   [--dir ./src/emails] [--port 3333] [--adapter ts|rust|python|go|ruby|dart|java|csharp|php] [--open]
emailfn check [--dir ./src/emails] [--adapter ts|rust|python|go|ruby|dart|java|csharp|php] [--json]
emailfn -V
```

- `--dir` defaults to `./src/emails`; `--adapter` is auto-detected when omitted (falling back to `ts`).
- `emailfn init` creates `welcome` in the language you pick and never overwrites an existing one.
- `emailfn dev --open` (or `-o`) opens the preview URL in your default browser once the server is ready. The dev server binds to `127.0.0.1` and prints the URL it is running on.
- `emailfn check` renders every template once using `@example`/`@default` seeds, with its subject and plain text, and exits `1` if any fail. `--json` prints a machine-readable report (`ok`, `dir`, `adapter`, `templates`, `summary`).
- Missing directories and busy ports exit with a short message.

In the viewer:

| Shortcut | Action |
|----------|--------|
| `/` or `⌘K` / `Ctrl+K` | Focus template search |
| `↑` / `↓` / `Home` / `End` | Move focus through sidebar rows |
| `←` / `→` | Collapse / expand a focused folder |
| `Enter` in search | Select the matching (or first) template |
| `Esc` | Clear search / return focus to sidebar / close mobile drawer or dialog |
| `R` | Refresh templates and preview (ignored while typing) |
| Drag, arrow keys, or `Home`/`End` on the panel separator | Resize the Variables panel |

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

Same idea everywhere: a function that returns an HTML string. Your template runs in its own language with the toolchain you already have installed.

| | Files | Needs |
|---|---|---|
| 💙 **TypeScript** | `.ts` | nothing else |
| 🐍 **Python** | `.py` | `python3` |
| 💎 **Ruby** | `.rb` | `ruby` |
| 🐘 **PHP** | `.php` | `php` |
| 🐹 **Go** | `.go` | `go` |
| 🦀 **Rust** | `.rs` | `cargo` (slow first render) |
| 🎯 **Dart** | `.dart` | `dart` |
| ☕ **Java** | `.java` | a JDK |
| 🟣 **C#** | `.cs` | `dotnet` |

Each language has a [small convention](apps/landing/content/docs/conventions/index.md) for props, examples, and defaults.

> More? Open an issue or PR for another adapter.

## Acknowledgements

Biggest acknowledgement to [react-email](https://github.com/resend/react-email). Emailfn is just the simpler, smaller-scoped, multi-language version of their CLI.

## License

MIT.
