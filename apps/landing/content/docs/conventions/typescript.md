---
title: TypeScript convention
description: How emailfn reads TypeScript params, examples, and defaults.
---

# TypeScript convention

## Shape

Export a type ending in `Props`, then pass it to the default render function.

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
