---
title: Python convention
description: How emailfn reads Python params, examples, and defaults.
---

# Python convention

## Shape

Use typed keyword arguments on `render`.

```py
# emailfn: name @example "Friend"
def render(name: str, new_user: bool = False):
    return f"<h1>Hello {name}</h1>"
```

## Examples

Use an `emailfn` comment when the value only seeds the Variables panel.

```py
# emailfn: name @example "Jane"
def render(name: str):
    ...
```

## Defaults

Use normal Python default arguments only for real runtime fallbacks.

```py
def render(new_user: bool = False):
    ...
```

Supported types: `str`, `int`, `float`, `bool`.

Existing `render(props)` templates can render, but variables are not inferred.
