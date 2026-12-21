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

- Use one render entrypoint per template.
- Keep preview params in the typed props shape or render signature.
- Supported variable types: `string`, `number`, `boolean`.
- `emailfn` parses conventions per adapter; the core only asks the adapter for a JS schema.
- `emailfn check` renders each template once using the same `@example`/`@default` seeds, so broken or invalid templates fail fast.

## Languages

- [TypeScript](/conventions/typescript)
- [Dart](/conventions/dart)
- [Rust](/conventions/rust)
- [Go](/conventions/go)
- [Python](/conventions/python)
- [Ruby](/conventions/ruby)
- [Java](/conventions/java)
- [C#](/conventions/csharp)
- [PHP](/conventions/php)
