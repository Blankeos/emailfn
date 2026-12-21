---
title: Python convention
description: How emailfn reads Python params, examples, and defaults.
---

## Shape

Use typed arguments on `render`. Keyword-only arguments after `*` and `emailfn` comments are both supported.

```py
# emailfn: name @example "Friend"
def render(name: str, *, new_user: bool = False):
    return f"<h1>Hello {name}</h1>"
```

## Examples

Use an `emailfn` comment when the value only seeds the Variables panel. `True`/`False` in defaults and `@example` parse as booleans; boolean words inside quoted strings are left alone.

```py
# emailfn: name @example "Jane"
def render(name: str):
    ...
```

## Defaults

Use normal Python default arguments only for real runtime fallbacks. Quoted defaults may contain commas, escaped quotes, or a trailing backslash.

```py
def render(new_user: bool = False, note: str = "Hi, there"):
    ...
```

Supported types: `str`, `int`, `float`, `bool`.

Existing `render(props)` templates can render, but variables are not inferred.
