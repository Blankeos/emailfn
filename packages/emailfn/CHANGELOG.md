# emailfn

## 0.1.1

### Patch Changes

- 7b83b8e: Your coding agent can now learn emailfn from the CLI and check its own work.
  
  - `emailfn` on its own prints the steps and a complete template.
  - New `emailfn render <template>` prints an email's HTML, subject or plain text without a browser. `--props` changes the values and `--json` prints everything.
  - `emailfn init <name>` names the new template, like `emailfn init billing/receipt`.
  - Errors say what to do next, and extra arguments are now an error instead of being ignored.
- e4496cb: Blood emails render again with Blood 0.0.23 and newer, and their errors keep the details.
- 9b6e799: The viewer's toolbar stays put when you switch between Preview, HTML and Text.
