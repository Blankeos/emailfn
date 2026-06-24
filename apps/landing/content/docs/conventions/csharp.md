---
title: C# convention
description: How emailfn reads C# params, examples, and defaults.
---

# C# convention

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

The Variables panel uses lower-camel param names, so `Name` becomes `name`.

## Defaults

Use property initializers or `@default` only for real runtime fallbacks.

```csharp
public bool NewUser { get; set; } = false;
```

Supported types: `string`, numeric primitives, `bool`.
