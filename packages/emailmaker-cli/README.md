# @emailmaker/cli

CLI for developing email templates with hot reload.

## Installation

```bash
bun add -g @emailmaker/cli
```

## Usage

Create a directory with email templates, e.g., `./emails/welcome.ts`:

```typescript
export default function() {
  return `
    <html>
      <body>
        <h1>Welcome!</h1>
      </body>
    </html>
  `;
}
```

Run:

```bash
emailmaker dev
```

Open http://localhost:3333 to see the list of templates.
