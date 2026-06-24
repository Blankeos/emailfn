---
title: Email conventions
description: The template shapes emailfn can understand during local preview.
---

# Email conventions

`emailfn dev` works best when your templates follow a small convention per language.

You can always deviate from these conventions. Your template can still render if your adapter can call it, but emailfn may not be able to infer variables, defaults, or typed controls for live preview.

Follow the convention when you want `emailfn dev` to be useful: automatic variables, default values, and safer preview renders.

## Shared rules

- Use one render entrypoint per template.
- Keep preview params in the typed props shape or render signature.
- Defaults are used by the Variables panel and are also applied before rendering.
- Supported variable types: `string`, `number`, `boolean`.

## Languages

- [TypeScript](/docs/conventions/typescript)
- [Dart](/docs/conventions/dart)
- [Rust](/docs/conventions/rust)
- [Go](/docs/conventions/go)
- [Python](/docs/conventions/python)
- [Ruby](/docs/conventions/ruby)
