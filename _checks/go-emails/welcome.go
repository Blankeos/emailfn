package main

import "fmt"

type WelcomeProps struct {
	Name       string `json:"name" example:"friend"`
	Count      int    `json:"count" example:"3"`
	Subscribed bool   `json:"subscribed" example:"true"`
}

func RenderWelcome(props WelcomeProps) (string, error) {
	subscribed := "no"
	if props.Subscribed {
		subscribed = "yes"
	}
	return fmt.Sprintf("<h1>Hello %s</h1><p>Count: %d</p><p>Subscribed: %s</p>", shout(props.Name), props.Count, subscribed), nil
}
