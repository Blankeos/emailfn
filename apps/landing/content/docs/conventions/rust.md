---
title: Rust convention
description: How emailfn reads Rust params, examples, and defaults.
---

# Rust convention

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

Use `@example` in a field doc comment when the value only seeds the Variables panel.

```rust
/// @example "Jane"
pub name: String,
```

## Defaults

Use `@default` only for values emailfn should merge into JSON before deserializing `Props`.

```rust
/// @default false
pub new_user: bool,
```

Supported types: `String`, numeric primitives, `bool`.
