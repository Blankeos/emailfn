package main

import "fmt"

func RenderWelcome(props map[string]any) (string, error) {
	return fmt.Sprintf("<h1>Hello %s</h1>", shout(props["name"].(string))), nil
}
