package marketing

import "fmt"

type LaunchProps struct {
	// Who the email is for.
	FirstName string `example:"Ana"`
	Url       string
	Note      *string
	Ratio     float64 `default:"1.5"`
	Tags      []string
}

func RenderLaunch(props LaunchProps) string {
	fmt.Println("debug output")
	note := "none"
	if props.Note != nil {
		note = *props.Note
	}
	if props.Url == "" {
		props.Url = home()
	}
	return fmt.Sprintf("<p>%s|%s|%s|%v|%d</p>", props.FirstName, props.Url, note, props.Ratio, len(props.Tags))
}
