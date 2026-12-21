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
    /// @example "Friend"
    pub name: String,

    /// @default false
    pub new_user: bool,
}

pub fn render(props: Props) -> String {
    format!("<h1>Hello {}</h1>", props.name)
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

Supported types: `String`, numeric primitives, `bool`. Param names come from the Rust field names, so keep any `#[serde(rename = "…")]` value matching the field name (or omit the rename) so the generated harness can deserialize the params JSON.
