---
title: Go convention
description: How emailfn reads Go params, examples, and defaults.
---

## Shape

Define a typed props struct and pass it to `Render<Name>`.

```go
package emails

type WelcomeProps struct {
	Name    string `json:"name" example:"Ada"`
	NewUser bool   `json:"newUser" default:"true"`
}

func RenderWelcome(props WelcomeProps) (string, error) {
	greeting := "Welcome back"
	if props.NewUser {
		greeting = "Welcome"
	}
	return "<h1>" + greeting + ", " + props.Name + "</h1>", nil
}
```

## Examples

Use `example` tags for preview-only seed values. `@example` in a doc comment above the field works too. The variable name comes from the `json` tag (or the lower-cased field name when the tag has no name), and fields tagged `json:"-"` are skipped.

```go
Name string `json:"name" example:"Jane"`
```

## Defaults

Use `default` tags only for real fallback values. `@default` in a doc comment works too.

```go
NewUser bool `json:"newUser" default:"false"`
```

Supported types: `string`, numeric primitives, `bool`.

## Helpers and imports

The function name follows the file name: `marketing/order_receipt.go` needs `RenderOrderReceipt`. It may return `string` or `(string, error)`, and may take no props at all.

If your templates live inside a Go module, they render in that module, so its packages and dependencies are available. Without a `go.mod`, only the standard library is.
