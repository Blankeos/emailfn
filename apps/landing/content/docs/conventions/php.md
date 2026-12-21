---
title: PHP convention
description: How emailfn reads PHP params, examples, and defaults.
---

## Shape

Use a top-level `render` function with typed parameters.

```php
<?php
# emailfn: name @example "Friend"
function render(string $name, bool $newUser = false): string {
  return "<h1>Hello " . $name . "</h1>";
}
```

## Examples

Use an `emailfn` comment (`#` or `//`) when the value only seeds the Variables panel. Bool literals in comments and defaults are case-insensitive (`TRUE`, `False`), while quoted strings are preserved.

```php
# emailfn: name @example "Jane"
function render(string $name): string {
  // ...
}
```

## Defaults

Use normal PHP parameter defaults only for real runtime fallbacks. When a parameter has no PHP default, you can declare a fallback in a comment instead:

```php
# emailfn: label @default "there"
function render(string $name, string $label, bool $newUser = false): string {
  // ...
}
```

Nullable type hints like `?string` map to their underlying type. Supported types: `string`, `int`, `float`, `bool`.

Existing `render($props)` templates can render, but variables are not inferred.
