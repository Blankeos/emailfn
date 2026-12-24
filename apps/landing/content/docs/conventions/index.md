---
title: Email conventions
description: The template shapes emailfn can understand during local preview.
---

`emailfn dev` works best when each template follows a small language convention.

You can deviate from these conventions. Your template can still render if the adapter can call it, but emailfn may not infer variables, examples, defaults, or typed controls for live preview.

## Examples vs defaults

These are different on purpose:

- `example` seeds the Variables panel in `emailfn dev`.
- `default` is a real runtime fallback and is applied before rendering.
- Required params should usually use `example`, not `default`.
- Use `default` only when the template truly works without the caller passing that value.

```ts
/** @example "Jane" */
name: string // required, but preview starts with Jane

/** @default false */
newUser: boolean // optional at render time
```

## Shared rules

- Use one render function per template file. It may take no props.
- Supported variable types are `string`, `number`, and `boolean`. TypeScript, JavaScript, and [Blood](/conventions/blood#lists) also support [lists](/conventions/typescript#lists). Anything else is left out of the Variables panel, so give it a default in the template if you want it to render in preview.
- TypeScript, JavaScript, and [Blood](/conventions/blood#subject-and-plain-text) templates can also export a [subject and a plain-text version](/conventions/typescript#subject-and-plain-text).
- Optional fields, and defaults only the language can work out (a constant, `null`), start as "Not set" and are not passed to your function.
- In TypeScript, JavaScript, Go, Rust, Dart, Java, C#, and Blood, the first line of a field's doc comment appears under its input.

## Folders and helpers

Templates can be nested. `marketing/launch.py` becomes `marketing/launch`.

Files and folders starting with `_` are helpers: templates can use them, but they are not listed. This works in every language, and one broken template does not stop the others from rendering.

## Languages

- [TypeScript and JavaScript](/conventions/typescript)
- [Dart](/conventions/dart)
- [Rust](/conventions/rust)
- [Go](/conventions/go)
- [Python](/conventions/python)
- [Ruby](/conventions/ruby)
- [Java](/conventions/java)
- [C#](/conventions/csharp)
- [PHP](/conventions/php)
- [Blood](/conventions/blood)
