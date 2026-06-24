---
title: Go convention
description: How emailfn reads Go params, examples, and defaults.
---

# Go convention

## Shape

Define a typed props struct and pass it to `Render<Name>`.

```go
type WelcomeProps struct {
	Name    string `json:"name" example:"Friend"`
	NewUser bool   `json:"newUser" default:"false"`
}

func RenderWelcome(props WelcomeProps) (string, error) {
	return "<h1>Hello " + props.Name + "</h1>", nil
}
```

## Examples

Use `example` tags for preview-only seed values.

```go
Name string `json:"name" example:"Jane"`
```

## Defaults

Use `default` tags only for real fallback values.

```go
NewUser bool `json:"newUser" default:"false"`
```

Supported types: `string`, numeric primitives, `bool`.
