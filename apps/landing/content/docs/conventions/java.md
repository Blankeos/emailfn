---
title: Java convention
description: How emailfn reads Java params, examples, and defaults.
---

## Shape

Use a template class named after the file, a nested `Props` class, and a static `render` method.

```java
class Welcome {
  static class Props {
    /** @example "Ada" */
    public String name;
    public boolean newUser = true;
  }

  static String render(Props props) {
    String greeting = props.newUser ? "Welcome" : "Welcome back";
    return "<h1>" + greeting + ", " + props.name + "</h1>";
  }
}
```

For `welcome.java`, emailfn calls `Welcome.render(props)`. A `package` line and a `record Props(...)` work too.

## Examples

Use a field doc comment when the value only seeds the Variables panel.

```java
/** @example "Jane" */
public String name;
```

## Defaults

Use field initializers or `@default` only for real runtime fallbacks.

```java
public boolean newUser = false;
```

Supported types: `String`, numeric primitives/wrappers, `boolean`/`Boolean`.
