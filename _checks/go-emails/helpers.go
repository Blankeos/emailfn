package main

import "strings"

func shout(value string) string {
	return strings.ToUpper(strings.TrimSpace(value))
}
