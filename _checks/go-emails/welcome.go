package main

import "fmt"

func RenderWelcome(props map[string]any) (string, error) {
	name, _ := props["name"].(string)
	if name == "" {
		name = "friend"
	}

	return fmt.Sprintf("<h1>Hello %s</h1>", shout(name)), nil
}
