---
title: Rust convention
description: How emailfn reads Rust params, examples, and defaults.
---

## Shape

Define `pub struct Props` and render with `Props`.

```rust
use serde::Deserialize;

#[derive(Deserialize)]
pub struct Props {
    /// @example "Ada"
    pub name: String,
    /// @default true
    pub new_user: bool,
}

pub fn render(props: Props) -> String {
    let greeting = if props.new_user { "Welcome" } else { "Welcome back" };
    format!("<h1>{greeting}, {}</h1>", props.name)
}
```

## Examples

Use `@example` in a field doc comment when the value only seeds the Variables panel. Tags are read through `#[serde(...)]` attributes placed between the comment and the field.

```rust
/// @example "Jane"
#[serde(rename = "name")]
pub name: String,
```

## Defaults

Use `@default` only for values emailfn should merge into JSON before deserializing `Props`.

```rust
/// @default false
pub new_user: bool,
```

Supported types: `String`, numeric primitives, `bool`, and `Option<T>` of those. An `Option` field starts as "Not set". `#[serde(rename = "…")]` and `#[serde(rename_all = "…")]` are respected, so the Variables panel shows the JSON names.

Templates can use the standard library, `serde`, and `serde_json`. Other crates are not available during preview.
