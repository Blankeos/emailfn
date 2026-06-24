---
title: Rust convention
description: How emailfn reads Rust params and defaults.
---

# Rust convention

## Shape

Define `pub struct Props` and render with `Props`.

```rust
use serde::Deserialize;

#[derive(Deserialize)]
pub struct Props {
    /// @default "Friend"
    pub name: String,

    /// @default false
    pub new_user: bool,
}

pub fn render(props: Props) -> String {
    format!("<h1>Hello {}</h1>", props.name)
}
```

## Defaults

- Put `@default` in a field doc comment.
- `String`, numeric primitives, and `bool` are supported.
- Defaults are merged into JSON before deserializing `Props`.
