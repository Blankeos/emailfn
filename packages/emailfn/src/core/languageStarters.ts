// biome-ignore-all lint/suspicious/noTemplateCurlyInString: Dart and Blood interpolate with the same syntax
import { pascalCase, safeModuleName, templateNameFromPath } from "../adapters/harness"
import type { AdapterName } from "../types"

type StarterLanguage = Exclude<AdapterName, "ts">

const STYLE = {
  body: "margin: 0; padding: 40px 16px; background-color: #f4f4f5; font-family: Helvetica, Arial, sans-serif;",
  card: "max-width: 480px; margin: 0 auto; padding: 28px; background-color: #ffffff; border: 1px solid #e4e4e7; border-radius: 8px;",
  heading: "margin: 0 0 10px; font-size: 22px; line-height: 30px; color: #09090b;",
  text: "margin: 0 0 20px; font-size: 15px; line-height: 24px; color: #52525b;",
  button:
    "display: inline-block; padding: 10px 18px; font-size: 14px; color: #ffffff; background-color: #18181b; border-radius: 6px; text-decoration: none;",
}

/** The same welcome email in each language. Attributes use single quotes to avoid escaping. */
function html(indent: string, firstName: string, actionUrl: string) {
  return [
    `<body style='${STYLE.body}'>`,
    `  <div style='${STYLE.card}'>`,
    `    <h1 style='${STYLE.heading}'>Welcome aboard, ${firstName}</h1>`,
    `    <p style='${STYLE.text}'>Your account is ready.</p>`,
    `    <a href='${actionUrl}' style='${STYLE.button}'>Open your dashboard</a>`,
    "  </div>",
    "</body>",
  ]
    .map((line) => indent + line)
    .join("\n")
}

const URL = "https://example.com"

const starters: Record<StarterLanguage, (name: string, key: string) => string> = {
  python: () => `# emailfn: first_name @example "Ada"
def render(first_name: str, action_url: str = "${URL}"):
    return f"""
${html("", "{first_name}", "{action_url}")}
"""
`,
  ruby: () => `# emailfn: first_name @example "Ada"
def render(first_name:, action_url: "${URL}")
  <<~HTML
${html("    ", "#{first_name}", "#{action_url}")}
  HTML
end
`,
  php: () => `<?php
# emailfn: firstName @example "Ada"
function render(string $firstName, string $actionUrl = "${URL}"): string {
  return <<<HTML
${html("  ", "{$firstName}", "{$actionUrl}")}
  HTML;
}
`,
  go: (name) => `package emails

import "fmt"

type ${name}Props struct {
	// The recipient's first name.
	FirstName string \`json:"firstName" example:"Ada"\`
	// Where the main button should take them.
	ActionURL string \`json:"actionUrl" default:"${URL}"\`
}

func Render${name}(props ${name}Props) (string, error) {
	return fmt.Sprintf(\`
${html("", "%s", "%s")}
\`, props.FirstName, props.ActionURL), nil
}
`,
  rust: () => `use serde::Deserialize;

#[derive(Deserialize)]
pub struct Props {
    /// The recipient's first name.
    /// @example "Ada"
    pub first_name: String,

    /// Where the main button should take them.
    /// @default "${URL}"
    pub action_url: String,
}

pub fn render(props: Props) -> String {
    let Props { first_name, action_url } = props;
    format!(
        r#"
${html("", "{first_name}", "{action_url}").replaceAll("{font", "{{font")}
"#
    )
}
`,
  dart: () => `class Props {
  /// The recipient's first name.
  /// @example "Ada"
  final String firstName;

  /// Where the main button should take them.
  final String actionUrl;

  const Props({
    required this.firstName,
    this.actionUrl = '${URL}',
  });
}

String render(Props props) {
  return """
${html("", "${props.firstName}", "${props.actionUrl}")}
""";
}
`,
  java: (name) => `class ${name} {
  static class Props {
    /** The recipient's first name. @example "Ada" */
    public String firstName;

    /** Where the main button should take them. */
    public String actionUrl = "${URL}";
  }

  static String render(Props props) {
    return """
${html("      ", "%s", "%s")}
      """.formatted(props.firstName, props.actionUrl);
  }
}
`,
  csharp: (name) => `public class ${name}Props {
  /// The recipient's first name.
  /// @example "Ada"
  public string FirstName { get; set; } = null!;

  /// Where the main button should take them.
  public string ActionUrl { get; set; } = "${URL}";
}

public class ${name} {
  public static string Render(${name}Props props) {
    return $@"
${html("", "{props.FirstName}", "{props.ActionUrl}")}
";
  }
}
`,
  blood: (_, key) => `namespace emails.${key.split("/").map(bloodName).join(".")}

pub struct Props {
    /// The recipient's first name.
    /// @example "Ada"
    first_name: str,

    /// Where the main button should take them.
    action_url: str = "${URL}",
}

pub fn render(props: Props) -> str {
    "
${html("", "${props.first_name}", "${props.action_url}")}
"
}

pub fn subject(props: Props) -> str {
    "Welcome aboard, \${props.first_name}"
}
`,
}

/** Blood does not run a program from a namespace part that starts with `_`. */
function bloodName(part: string) {
  return safeModuleName(part).toLowerCase().replace(/^_/, "email_")
}

export function languageStarter(language: StarterLanguage, key: string) {
  return starters[language](pascalCase(templateNameFromPath(key)), key)
}
