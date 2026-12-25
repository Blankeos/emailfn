# 📧 emailfn

**Storybook for your email templates.** Just JavaScript. Or Go, Python, Rust and six more. No special framework.

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="https://raw.githubusercontent.com/Blankeos/emailfn/main/.github/assets/viewer-dark.png">
  <img src="https://raw.githubusercontent.com/Blankeos/emailfn/main/.github/assets/viewer-light.png" width="1280" alt="The emailfn viewer: templates on the left, an order receipt in the middle, and its variables on the right">
</picture>

An email is a function that returns an HTML string. `emailfn` previews it as you write, and your app calls the same function and sends the string with the mailer you already have.

## Why use it

- [x] **Plain functions** — default export returns HTML; your stack stays boring on purpose.
- [x] **Live preview** — nested file tree, search (`/` or `⌘K`), variables from your types, and reload on save that also picks up helpers.
- [x] **Preview tools** — phone width, the email in light or dark mode, its subject and plain text, HTML source with copy/download, deep links (`?template=…`), and template starters.
- [x] **Send a test** — one click sends to a temporary [Ethereal](https://ethereal.email) inbox you open in the browser. No SMTP setup, and nothing reaches a real address.
- [x] **AI-friendly** — small files, obvious contract; [coding agents](#for-coding-agents) learn it from the CLI and check their own work.
- [x] **No config file** — `emailfn dev --dir …` and you're done.
- [x] **Bun-native** — runs `.ts` and `.js` templates directly, with no build step.

## Installation

```sh
bun install -g emailfn                  # or: npm install -g emailfn
```

emailfn runs on [Bun](https://bun.sh), so you need Bun installed even if you install with npm. Your own app doesn't have to use it.

## For coding agents

Paste this to your agent:

> Write my emails with emailfn. Run `bunx emailfn` to learn how.

That prints the steps, a complete template and every command. The loop needs no browser and nothing to stop:

```sh
bunx emailfn init welcome                                  # writes src/emails/welcome.ts
bunx emailfn check                                         # renders every email, exits 1 if any fail
bunx emailfn render welcome --props '{"firstName":"Ada"}'  # prints the HTML
```

`emailfn dev` is the live preview for people, and runs until you stop it. There's also an [llms.txt](https://emailfn.taleon.workers.dev/llms.txt).

## Usage

1. Create a starter template and preview it:

```sh
emailfn init         # --adapter js, python, go, rust, ruby, php, java, csharp, dart, blood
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

Fields without `@default` are still editable; `@example` seeds the preview and `@default` is applied at render time. The first JSDoc line becomes help text under the input, `"free" | "pro"` becomes a dropdown, and optional fields can be left "Not set". In TypeScript, JavaScript and Blood, lists work too: `string[]`, or a list of objects like `{ name: string; price: number }[]`, with `@example [{ name: "Beans", price: 12 }]`.

Prefer plain JavaScript? Name it `.js` and describe the props in JSDoc:

```javascript
/**
 * @param {object} props
 * @param {string} props.firstName The recipient's first name.
 * @param {string} [props.actionUrl="https://example.com"]
 * @example welcome({ firstName: "Friend" })
 */
export default function welcome(props) {
  return `<h1>Welcome, ${props.firstName}!</h1><a href="${props.actionUrl}">Open</a>`;
}
```

A TypeScript, JavaScript or Blood template can also export its subject and plain-text version. Both are optional, take the same props, and show up in the viewer:

```typescript
export const subject = (params: WelcomeEmailProps) => `Welcome, ${params.firstName}`;
export const text = (params: WelcomeEmailProps) => `Open your account: ${params.actionUrl}`;
```

3. Use the viewer — pick or search a template, tweak variables, switch to phone width or dark mode, read the HTML or plain text, and send a test to a temporary inbox. **+** adds another email without leaving the viewer, and refresh, copy link, and the viewer's theme are in the **•••** menu.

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

Templates in nested folders are addressed by their relative key (`marketing/launch`). Dotfiles and `_`-prefixed files/folders are treated as partials, not templates. Nested folders and `_` helpers work in all ten languages.

## CLI

```sh
emailfn init   [name] [--dir ./src/emails] [--adapter ts|js|rust|python|go|ruby|dart|java|csharp|php|blood]
emailfn dev    [--dir ./src/emails] [--port 3333] [--adapter ts|js|rust|python|go|ruby|dart|java|csharp|php|blood] [--open]
emailfn check  [--dir ./src/emails] [--adapter ts|js|rust|python|go|ruby|dart|java|csharp|php|blood] [--json]
emailfn render <template> [--dir ./src/emails] [--adapter …] [--props <json>] [--subject | --text | --json]
emailfn -V
```

- `--dir` defaults to `./src/emails`; `--adapter` is auto-detected when omitted (falling back to `ts`, which also covers `.js`).
- `emailfn init` creates `welcome`, or the name you give it (`billing/receipt`), in the language you pick. It never overwrites a file.
- `emailfn dev --open` (or `-o`) opens the preview URL in your default browser once the server is ready. The dev server binds to `127.0.0.1` and prints the URL it is running on.
- `emailfn check` renders every template once using `@example`/`@default` seeds, with its subject and plain text, and exits `1` if any fail. `--json` prints a machine-readable report (`ok`, `dir`, `adapter`, `templates`, `summary`).
- `emailfn render` prints one email's HTML using the same seeds. `--props` replaces some of them, `--subject` and `--text` print those instead, and `--json` prints everything.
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
| Drag, arrow keys, or `Home`/`End` on the edge of the panel | Resize the Variables panel |

## Development

```sh
bun install
bun test                 # core + server + HMR tests
bun run build            # viewer, CLI, and landing docs
bun run dev              # rebuild viewer + CLI watcher
bun run dev:landing      # landing/docs site
```

The landing site and docs live in `apps/landing`; the CLI + viewer live in `packages/emailfn`.

### Releasing

1. Run `bun run changeset` with your change, pick patch or minor, and commit the file it adds.
2. Once that's on `main`, a "Version Packages" PR opens with the new version and changelog. It keeps itself up to date.
3. Merge the PR. GitHub Actions tests the package, publishes it to npm, and adds the tag and GitHub release.

## 📁 Languages supported

Same idea everywhere: a function that returns an HTML string. Your template runs in its own language with the toolchain you already have installed.

| | Files | Needs |
|---|---|---|
| 💙 **TypeScript / JavaScript** | `.ts`, `.js`, `.mjs` | nothing else |
| 🐍 **Python** | `.py` | `python3` |
| 💎 **Ruby** | `.rb` | `ruby` |
| 🐘 **PHP** | `.php` | `php` |
| 🐹 **Go** | `.go` | `go` |
| 🦀 **Rust** | `.rs` | `cargo` (slow first render) |
| 🎯 **Dart** | `.dart` | `dart` |
| ☕ **Java** | `.java` | a JDK |
| 🟣 **C#** | `.cs` | `dotnet` |
| 🩸 **Blood** | `.blood` | `blood` |

Each language has a [small convention](https://github.com/Blankeos/emailfn/blob/main/apps/landing/content/docs/conventions/index.md) for props, examples, and defaults.

> More? Open an issue or PR for another adapter.

## Acknowledgements

Biggest acknowledgement to [react-email](https://github.com/resend/react-email). Emailfn is just the simpler, smaller-scoped, multi-language version of their CLI.

## License

[MIT](https://github.com/Blankeos/emailfn/blob/main/LICENSE)
