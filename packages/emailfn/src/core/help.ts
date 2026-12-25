// biome-ignore-all lint/suspicious/noTemplateCurlyInString: the example template interpolates

/** Shown by bare `emailfn` and `emailfn --help`. It has to be enough to go from nothing to a checked email. */
export const GUIDE = `
Start here:
  emailfn init welcome     Writes src/emails/welcome.ts. Edit it, or add files next to it.
  emailfn check            Every email should pass.
  emailfn render welcome   Print the HTML, no browser needed.
  emailfn dev --open       See it in the browser.

A template is a file whose function returns HTML:

  // src/emails/welcome.ts
  export type WelcomeProps = {
    /** @example "Ada" */
    name: string
  }

  export const subject = ({ name }: WelcomeProps) => \`Welcome, \${name}\`

  export default function welcome({ name }: WelcomeProps) {
    return \`<h1>Welcome, \${name}!</h1>\`
  }

  @example fills the preview. subject and text are optional (TypeScript, JavaScript, Blood).
  Files and folders starting with _ are shared helpers, not templates.
  Values go in as they are, so escape anything a user typed.
  To send it, call the function in your app and give the HTML to your mailer.

Other languages: emailfn init --adapter python (js, go, rust, ruby, php, java, csharp, dart, blood)
Not installed? Put bunx in front: bunx emailfn check
Every command takes --dir if your emails aren't in ./src/emails.
Docs: https://emailfn.taleon.workers.dev/llms.txt
`

export const INIT_HELP = `
Examples:
  emailfn init                           src/emails/welcome.ts
  emailfn init billing/receipt           src/emails/billing/receipt.ts
  emailfn init --adapter python          src/emails/welcome.py

In TypeScript and JavaScript, the names welcome, otp and reset-password come filled in.
Other names start blank. In JavaScript, keep the JSDoc directly above the default export:
it is where the examples come from. It never overwrites a file. You can also just write the file yourself.
`

export const DEV_HELP = `
Keeps running until you stop it (Ctrl+C).
To test emails without a browser, use "emailfn check" and "emailfn render <template>".
`

export const CHECK_HELP = `
Uses each template's @example and @default values, and also runs its subject and text.
Exits 0 when every email renders, 1 when any fails or the folder is missing.
`

export const RENDER_HELP = `
Uses the template's @example and @default values. --props replaces the ones you name.

Examples:
  emailfn render welcome > welcome.html
  emailfn render billing/receipt --props '{"total":42}'
  emailfn render welcome --json          { ok, template, props, subject, text, html }
`
