package main

import "fmt"

type WelcomeProps struct {
	Name string `json:"name" default:"friend"`
}

func RenderWelcome(props WelcomeProps) (string, error) {
	return fmt.Sprintf("<h1>Hello %s</h1>", shout(props.Name)), nil
}
