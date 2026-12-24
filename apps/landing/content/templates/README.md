# Site templates

The emails on the templates page. They all belong to Loudwell, a made-up company that rents rehearsal
rooms to bands.

Each one is two files with the same name:

- `welcome.ts` is the email people copy.
- `welcome.mdx` holds its title, description and category for the site.

`_layout.ts` draws every email and holds the brand at the top. People copy it once.

Preview them like any other emails, from the repo root:

```sh
bun run packages/emailfn/src/cli.ts dev --dir apps/landing/content/templates
```

## Adding one

1. Write `name.ts`. Return an `Email` from `content`, and export `subject`, `text` and a default
   function that returns the HTML.
2. Give every prop an `@example`, written as JSON. The site previews and `emailfn check` both use it.
3. Add `name.mdx`, and put `name` where it belongs in `order` in `src/utils/email-templates.ts`.

## Keeping them good

- One heading, one or two sentences, one button.
- Say how long links and codes work, and what to do if the email wasn't expected.
- Styles are inline and the layout is tables, because Outlook needs both. The classes only change
  colors in dark mode.
- The email must still make sense with images blocked.
- Text is escaped in `_layout.ts`, so names with `<` or `&` are safe.
