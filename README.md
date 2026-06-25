# 📧 emailfn

**💡 Idea: Emails should just be functions that return HTML strings.**

`emailfn` is a tiny dev CLI for email live previews for any language—no React Email, no framework. Same convention whether you're on Svelte, Solid, Vue, or anything else: write functions, ship strings, use whatever mailer you already have.

## Why use it

- [x] **Plain functions** — default export returns HTML; your stack stays boring on purpose.
- [x] **Live preview** — file tree, prop editor from `*Props` types + `@default` JSDoc, WebSocket reload.
- [x] **Test in a real inbox** — one-click Ethereal sends from the viewer (zero SMTP setup for dev).
- [x] **AI-friendly** — small files, obvious contract; coding agents can write templates without learning a mail framework.
- [x] **No config file** — `emailfn dev --dir …` and you're done.
- [x] **Bun-native** — runs `.ts` templates directly; optional compiled `emailfn` binary for a single portable executable.

## Installation

```sh
brew install blankeos/tap/emailfn       # Homebrew (macOS/Linux)
npm install -g emailfn                  # or npm
bun install -g emailfn                  # or bun
curl -sSL https://raw.githubusercontent.com/Blankeos/emailfn/main/install.sh | sh # or linux/macos (via curl)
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
  /** @example "Friend" */
  firstName: string;
};

export default function welcome(params: WelcomeEmailProps) {
  return `<h1>Welcome, ${params.firstName}!</h1>`;
}
```

3. Use the viewer — pick a file, edit variables, flip mobile/desktop, send a test email when you need a real client check.

🎉 That's it! Now imagine the convenience when…

- You're on a Svelte/Vue/Solid backend and don't want React just for mail — templates stay plain TS + HTML.
- A teammate onboards — they run `emailfn dev`, open localhost, and never touch a separate Storybook for emails.
- You iterate with AI — one function per email, drop into `src/emails`, preview instantly. (I recommend Composer 2.5 / Kimi / Claude)

## 📁 Languages supported

Same idea everywhere: a function (or module) that returns an HTML string. Use `--adapter` when your templates aren’t TypeScript.

- [x] 💙 **TypeScript** — default; Bun runs `.ts` directly, `*Props` + `@default` power the variable editor (Most-supported)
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
