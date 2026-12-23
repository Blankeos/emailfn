---
title: Dart convention
description: How emailfn reads Dart params, examples, and defaults.
---

## Shape

Define a `Props` class and render with `Props`.

```dart
class Props {
  /// @example "Ada"
  final String name;
  final bool newUser;

  const Props({required this.name, this.newUser = true});
}

String render(Props props) {
  final greeting = props.newUser ? 'Welcome' : 'Welcome back';
  return '<h1>$greeting, ${props.name}</h1>';
}
```

## Examples

Use a field doc comment when the value is only for the preview UI.

```dart
/// @example "Jane"
final String name;
```

## Defaults

Use constructor defaults only when the value is a real fallback. Defaults are read from the `Props` constructor (const or regular), and quoted values may contain commas.

```dart
const Props({
  required this.name,
  this.newUser = false,
  this.note = "Hello, world",
});
```

Nullable field types like `int?` or `String?` map to their underlying type. Supported types: `String`, `int`, `double`, `num`, `bool`.

Existing `Map<String, dynamic>` templates can render, but variables are not inferred.
