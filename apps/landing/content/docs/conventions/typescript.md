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

Supported types: `string`, `number`, `boolean`.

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
