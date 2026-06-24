---
title: Go convention
description: How emailfn reads Go params and defaults.
---

# Go convention

## Shape

Define a typed props struct and pass it to `Render<Name>`.

```go
type WelcomeProps struct {
	Name    string `json:"name" default:"Friend"`
	NewUser bool   `json:"newUser" default:"false"`
}

func RenderWelcome(props WelcomeProps) (string, error) {
	return "<h1>Hello " + props.Name + "</h1>", nil
}
```

## Defaults

- Put param names in `json` tags.
- Put defaults in `default` tags.
- `string`, numeric primitives, and `bool` are supported.
