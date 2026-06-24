---
title: PHP convention
description: How emailfn reads PHP params, examples, and defaults.
---

# PHP convention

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

Use an `emailfn` comment when the value only seeds the Variables panel.

```php
# emailfn: name @example "Jane"
function render(string $name): string {
  // ...
}
```

## Defaults

Use normal PHP parameter defaults only for real runtime fallbacks.

```php
function render(bool $newUser = false): string {
  // ...
}
```

Supported types: `string`, `int`, `float`, `bool`.

Existing `render($props)` templates can render, but variables are not inferred.
