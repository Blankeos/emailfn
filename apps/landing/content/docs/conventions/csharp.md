---
title: C# convention
description: How emailfn reads C# params, examples, and defaults.
---

## Shape

Use a props class named `<Template>Props` and a template class with a static `Render` method.

```csharp
public class WelcomeProps {
  /// @example "Ada"
  public string Name { get; set; } = null!;
  public bool NewUser { get; set; } = true;
}

public class Welcome {
  public static string Render(WelcomeProps props) {
    var greeting = props.NewUser ? "Welcome" : "Welcome back";
    return $"<h1>{greeting}, {props.Name}</h1>";
  }
}
```

For `welcome.cs`, emailfn calls `Welcome.Render(props)`. Namespaces and `record` props work too.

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

Both properties and fields are read, including multiple fields in one declaration (`public string First = "one", Second = "two";`). Nullable value types like `int?` map to their underlying type. Computed properties (`public string Label => "computed";`) cannot be set, so they are not listed.

Supported types: `string`, numeric primitives, `bool`.
