---
title: Python convention
description: How emailfn reads Python params and defaults.
---

# Python convention

## Shape

Use typed keyword arguments on `render`.

```py
def render(name: str = "Friend", new_user: bool = False):
    return f"<h1>Hello {name}</h1>"
```

## Defaults

- Use normal Python default arguments.
- `str`, `int`, `float`, and `bool` are supported.
- Existing `render(props)` templates can render, but variables are not inferred.
