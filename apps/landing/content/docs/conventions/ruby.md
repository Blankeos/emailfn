---
title: Ruby convention
description: How emailfn reads Ruby params, examples, and defaults.
---

## Shape

Use keyword arguments on `render`.

```rb
# emailfn: name @example "Ada"
def render(name:, new_user: true)
  greeting = new_user ? "Welcome" : "Welcome back"
  "<h1>#{greeting}, #{name}</h1>"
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

Defaults that are not plain values (`BASE_URL`, `nil`) are left to Ruby: the variable starts as "Not set" and your default runs.

Existing `render(props)` templates can render, but variables are not inferred.
