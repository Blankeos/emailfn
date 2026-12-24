---
title: TypeScript convention
description: How emailfn reads TypeScript params, examples, and defaults.
---

## Shape

Export a default function that takes one typed props object. A `type`, an `interface`, or an inline object type all work, as long as it lives in the same file.

```ts
export type WelcomeProps = {
  /** @example "Ada" */
  name: string
  /** @default true */
  newUser: boolean
}

export default function render({ name, newUser }: WelcomeProps) {
  const greeting = newUser ? "Welcome" : "Welcome back"
  return `<h1>${greeting}, ${name}</h1>`
}
```

## Examples

Use `@example` when the value is only for the preview UI.

```ts
/** @example "Jane" */
name: string
```

## Defaults

Use `@default` only for real runtime fallback values.

```ts
/** @default false */
newUser: boolean
```

Supported types: `string`, `number`, `boolean`, and lists of those or of objects.

## Lists

`string[]`, `readonly string[]`, `Array<string>`, and lists of objects can be edited in the Variables panel: open an item to change it, remove it, or add another.

```ts
type Item = {
  /** @example "House blend" */
  name: string
  /** @example 12 */
  price: number
}

export type ReceiptProps = {
  /**
   * What was ordered.
   * @example
   * [
   *   { name: "House blend", price: 12 },
   *   { name: "Mug", price: 9.5 },
   * ]
   */
  items: Item[]
}

export default function receipt({ items }: ReceiptProps) {
  return `<ul>${items.map((item) => `<li>${item.name}: ${item.price}</li>`).join("")}</ul>`
}
```

Write the list's `@example` as JSON or as you would in code. It is only read, never run, so stick to plain values. Without one, the preview starts with a single item built from the examples on the item's own fields; new items start the same way.

The item type has to be in the same file, and its fields can be strings, numbers, or booleans. Fields of other types can't be edited, but values you give them in the list's `@example` still reach the template.

## Subject and plain text

Export `subject` and `text` next to the template to preview them too. Both are optional and take the same props:

```ts
export const subject = ({ name }: WelcomeProps) => `Welcome, ${name}`

export const text = ({ name }: WelcomeProps) => `Welcome, ${name}. Thanks for joining.`
```

The subject appears above the email and fills in the subject of a test send. The plain-text version has its own **Text** view and is sent along with the HTML. A plain string works as well as a function, and `emailfn check` fails if either one throws.

Your app can use the same exports when it sends:

```ts
import welcome, { subject, text } from "./emails/welcome"

await mailer.sendMail({ to, subject: subject(props), text: text(props), html: welcome(props) })
```

## Dark mode

When a template has `@media (prefers-color-scheme: dark)` styles, **Dark** in the viewer's header shows them. It only affects the email; the viewer's own theme is at the bottom of the sidebar.

## Descriptions

The first line of a JSDoc block is shown under the input in the Variables panel.

```ts
/**
 * Where the main button should take the recipient.
 * @default "https://example.com"
 */
actionUrl: string
```

Mark a field optional (`note?: string`) and it starts as "Not set", so you can preview the email both with and without it.

## Shared partials and helpers

Import shared helpers from relative files as usual. Imports are re-bundled on every render, so editing a helper also refreshes the preview. Prefix helper files or folders with `_` (for example `_footer.ts` or `_partials/button.ts`) to keep them out of the template list.

```ts
import footer from "../_footer"

export default function launch() {
  return `<main>…</main>${footer()}`
}
```

## Unions and nullability

Nullable unions keep their typed control when every non-null branch has the same type:

```ts
count: number | null
enabled?: boolean | undefined
label: (string | null)
```

These map to `number`, `boolean`, and `string` controls. Mixed unions (`number | string`) fall back to `string`.

Literal unions become a dropdown:

```ts
plan: "free" | "pro" | "team"
```

Tags can be split across adjacent JSDoc blocks above one field:

```ts
/** Recipient name. */
/** @example "Ada" */
name: string
```
