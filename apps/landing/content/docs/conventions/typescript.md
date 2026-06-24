---
title: TypeScript convention
description: How emailfn reads TypeScript params and defaults.
---

# TypeScript convention

## Shape

Export a type ending in `Props`, then pass it to the default render function.

```ts
export type WelcomeProps = {
  /** @default "Friend" */
  name: string

  /** @default false */
  newUser: boolean
}

export default function render(params: WelcomeProps) {
  return `<h1>Hello ${params.name}</h1>`
}
```

## Defaults

- Put `@default` on the property JSDoc.
- Strings, numbers, and booleans are supported.
- Defaults are applied before preview render.
