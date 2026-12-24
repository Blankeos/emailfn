import { createCssVariablesTheme } from "shiki"

/** Colors come from the `--code-*` variables in `app.css`, so code follows the site's theme. */
export const codeTheme = createCssVariablesTheme({
  name: "emailfn",
  variablePrefix: "--code-",
  fontStyle: false,
})
