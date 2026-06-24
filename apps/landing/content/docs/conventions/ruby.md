---
title: Ruby convention
description: How emailfn reads Ruby params, examples, and defaults.
---

# Ruby convention

## Shape

Use keyword arguments on `render`.

```rb
# emailfn: name @example "Friend"
def render(name:, new_user: false)
  "<h1>Hello #{name}</h1>"
end
```

## Examples

Use an `emailfn` comment when the value only seeds the Variables panel.

```rb
# emailfn: name @example "Jane"
def render(name:)
  ...
end
```

## Defaults

Use normal Ruby keyword defaults only for real runtime fallbacks.

```rb
def render(new_user: false)
  ...
end
```

String, number, and boolean defaults are supported.

Existing `render(props)` templates can render, but variables are not inferred.
