---
title: Blood convention
description: How emailfn reads Blood params, examples, and defaults.
---

## Shape

Define `pub fn render` with one struct argument, declared in the same file. A template with no variables takes no argument.

```blood
namespace emails.welcome

pub struct Props {
    /// @example "Ada"
    name: str,
    new_user: bool = true,
}

pub fn render(props: Props) -> str {
    let greeting = if props.new_user { "Welcome" } else { "Welcome back" }
    "<h1>$greeting, ${props.name}</h1>"
}
```

emailfn uses your own `blood`, from your `PATH` or `~/.blood/bin`. The first render can take a few seconds. After that, an edit takes about half a second.

## Examples

Use `@example` in the comment above a field when the value is only for the preview UI. The first line of the comment appears under the input.

```blood
/// Who the email is for.
/// @example "Jane"
name: str,
```

## Defaults

Use Blood's own field defaults.

```blood
new_user: bool = false,
home: str = emails.brand.HOME,
note: Option<str>,
```

A constant like `HOME`, and any `Option`, starts as "Not set".

Supported types: `str`, integers, `f32`, `f64`, `bool`, `Option<T>`, and `Vec<T>` of those or of a struct. Fields of other types need a default.

## Lists

`Vec<str>` and lists of structs can be edited in the Variables panel. Write the example on one line:

```blood
pub struct Item {
    name: str,
    price: f64 = 2.5,
}

pub struct Props {
    /// @example [{ name: "House blend", price: 12 }, { name: "Mug" }]
    items: Vec<Item>,
}
```

## Subject and plain text

Add `subject` and `text` to preview them too. Both are optional, take the same struct, and return `str`:

```blood
pub fn subject(props: Props) -> str { "Welcome, ${props.name}" }
pub fn text(props: Props) -> str { "Welcome, ${props.name}. Thanks for joining." }
```

They run in the same program as `render`, so if one fails, the whole preview does.

## Helpers

Give each file its own namespace and call helpers by their full name:

```blood
// emails/_partials/brand.blood
namespace emails.brand

pub const HOME: str = "https://example.com"
pub fn footer() -> str { "<footer>Sent by Acme</footer>" }
```

```blood
"<main>Hi</main>${emails.brand.footer()}"
```

emailfn builds the template with the helpers it uses from your email folder, plus Blood's standard library. Other packages, and code outside the folder, are not available during preview.
