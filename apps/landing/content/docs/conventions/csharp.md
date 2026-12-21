---
title: C# convention
description: How emailfn reads C# params, examples, and defaults.
---

## Shape

Use a props class named `<Template>Props` and a template class with a static `Render` method.

```csharp
public class WelcomeProps {
  /// @example "Friend"
  public string Name { get; set; } = null!;

  public bool NewUser { get; set; } = false;
}

public class Welcome {
  public static string Render(WelcomeProps props) {
    return $"<h1>Hello {props.Name}</h1>";
  }
}
```

For `welcome.cs`, emailfn calls `Welcome.Render(props)`.

## Examples

Use a property doc comment when the value only seeds the Variables panel.

```csharp
/// @example "Jane"
public string Name { get; set; } = null!;
```

The Variables panel uses lower-camel param names, so `Name` becomes `name`. `@example` and `@default` tags accept `true`/`false` as well as `True`/`False`; quoted strings are kept as written.

## Defaults

Use property initializers, field initializers, or `@default` only for real runtime fallbacks.

```csharp
public bool NewUser { get; set; } = false;
public string Label = "a;b";
public int? Retries;
```

Both properties and fields are read, including multiple fields in one declaration (`public string First = "one", Second = "two";`). Nullable value types like `int?` map to their underlying type. Expression-bodied properties (`public string Label => "computed";`) are listed without a default.

Supported types: `string`, numeric primitives, `bool`.
