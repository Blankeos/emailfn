---
title: TypeScript convention
description: How emailfn reads TypeScript params, examples, and defaults.
---

## Shape

Export a `type` alias ending in `Props` (not an `interface`) with top-level properties, then pass it to the default render function.

```ts
export type WelcomeProps = {
  /** @example "Friend" */
  name: string

  /** @default false */
  newUser: boolean
}

export default function render(params: WelcomeProps) {
  return `<h1>Hello ${params.name}</h1>`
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

Mark a field optional in the type (`note?: string`) to show an `optional` hint.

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

These map to `number`, `boolean`, and `string` controls. Mixed unions (`number | string`) and string literal unions (`"card" | "plain"`) fall back to `string`.

Tags can be split across adjacent JSDoc blocks above one field:

```ts
/** Recipient name. */
/** @example "Ada" */
name: string
```
