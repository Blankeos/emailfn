---
title: Java convention
description: How emailfn reads Java params, examples, and defaults.
---

# Java convention

## Shape

Use a template class named after the file, a nested `Props` class, and a static `render` method.

```java
class Welcome {
  static class Props {
    /** @example "Friend" */
    public String name;

    public boolean newUser = false;
  }

  static String render(Props props) {
    return "<h1>Hello " + props.name + "</h1>";
  }
}
```

For `welcome.java`, emailfn calls `Welcome.render(props)`.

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
