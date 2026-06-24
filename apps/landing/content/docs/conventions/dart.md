---
title: Dart convention
description: How emailfn reads Dart params and defaults.
---

# Dart convention

## Shape

Define a `Props` class and render with `Props`.

```dart
class Props {
  final String name;
  final bool newUser;

  const Props({
    this.name = 'Friend',
    this.newUser = false,
  });
}

String render(Props props) {
  return '<h1>Hello ${props.name}</h1>';
}
```

## Defaults

- Put defaults in the `Props` constructor.
- `String`, `int`, `double`, `num`, and `bool` are supported.
- Existing `Map<String, dynamic>` templates can render, but variables are not inferred.
