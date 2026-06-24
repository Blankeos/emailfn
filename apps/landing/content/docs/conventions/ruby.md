---
title: Ruby convention
description: How emailfn reads Ruby params and defaults.
---

# Ruby convention

## Shape

Use keyword arguments on `render`.

```rb
def render(name: "Friend", new_user: false)
  "<h1>Hello #{name}</h1>"
end
```

## Defaults

- Use normal Ruby keyword defaults.
- String, number, and boolean defaults are supported.
- Existing `render(props)` templates can render, but variables are not inferred.
