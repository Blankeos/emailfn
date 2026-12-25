// biome-ignore-all lint/suspicious/noTemplateCurlyInString: generated template files contain TS template placeholders

import { existsSync, mkdirSync, writeFileSync } from "node:fs"
import { dirname, resolve } from "node:path"
import { pascalCase, templateNameFromPath } from "../adapters/harness"
import type { EmailAdapter, FileNode } from "../types"
import { normalizeTemplateKey } from "./fileTree"
import { languageStarter } from "./languageStarters"

export const templateStarters = [
  {
    id: "welcome",
    label: "Welcome",
    description: "Greeting with a call-to-action button",
  },
  {
    id: "otp",
    label: "Verification code",
    description: "One-time code with an expiry note",
  },
  {
    id: "reset-password",
    label: "Password reset",
    description: "Reset link with expiry details",
  },
  {
    id: "blank",
    label: "Blank",
    description: "Minimal starting point",
  },
] as const

export type TemplateStarterId = (typeof templateStarters)[number]["id"]

export class TemplateCreateError extends Error {
  status: number
  code: string

  constructor(message: string, status = 400, code = "INVALID_TEMPLATE") {
    super(message)
    this.name = "TemplateCreateError"
    this.status = status
    this.code = code
  }
}

function typedExtension(name: string, extensions: string[]) {
  return extensions.find((extension) => name.toLowerCase().endsWith(extension))
}

/** Validate a user-entered template key such as `marketing/launch` or `welcome`. */
export function validateTemplateName(input: string, extensions = [".ts"]) {
  const normalized = normalizeTemplateKey(input)
  const extension = typedExtension(normalized, extensions)
  const key = extension ? normalized.slice(0, -extension.length) : normalized

  if (!key) {
    throw new TemplateCreateError("Enter a template name")
  }
  if (key.length > 80) {
    throw new TemplateCreateError("Template name must be 80 characters or fewer")
  }

  const segments = key.split("/")
  for (const segment of segments) {
    if (!/^[a-zA-Z0-9][a-zA-Z0-9_-]*$/.test(segment)) {
      throw new TemplateCreateError(
        "Use letters, numbers, dashes or underscores. Folders are separated with /"
      )
    }
  }

  return key
}

function isStarter(id: string): id is TemplateStarterId {
  return templateStarters.some((starter) => starter.id === id)
}

function page(options: { title: string; heading: string; body: string; footer?: string }) {
  const footer =
    options.footer ??
    `<p style="margin: 16px 0 0; font-size: 12px; line-height: 18px; color: #a1a1aa;">Sent with care · You can ignore this email if it is not relevant.</p>`

  return `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="utf-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1" />
  <title>${options.title}</title>
</head>
<body style="margin: 0; padding: 0; background-color: #f4f4f5; font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Helvetica, Arial, sans-serif;">
  <table role="presentation" cellpadding="0" cellspacing="0" border="0" width="100%" style="background-color: #f4f4f5; padding: 40px 16px;">
    <tr>
      <td align="center">
        <table role="presentation" cellpadding="0" cellspacing="0" border="0" width="100%" style="max-width: 560px; background-color: #ffffff; border: 1px solid #e4e4e7; border-radius: 8px;">
          <tr>
            <td style="padding: 28px 28px 0;">
              <p style="margin: 0; font-size: 13px; font-weight: 600; letter-spacing: 0.02em; color: #18181b;">Acme</p>
            </td>
          </tr>
          <tr>
            <td style="padding: 20px 28px 0;">
              <h1 style="margin: 0 0 10px; font-size: 22px; line-height: 30px; font-weight: 600; letter-spacing: -0.02em; color: #09090b;">${options.heading}</h1>
              ${options.body}
            </td>
          </tr>
          <tr>
            <td style="padding: 24px 28px 28px;">
              ${footer}
            </td>
          </tr>
        </table>
      </td>
    </tr>
  </table>
</body>
</html>
`
}

type Starter = {
  name: string
  typeName: string
  fields: {
    name: string
    type: "string" | "number"
    description: string
    example?: string | number
    default?: string | number
  }[]
  /** Everything between the function's braces. */
  body: string
}

function welcomeStarter(): Starter {
  const body = page({
    title: "Welcome",
    heading: `Welcome aboard, \${params.firstName}`,
    body: `<p style="margin: 0 0 20px; font-size: 15px; line-height: 24px; color: #52525b;">
                Your account is ready. Here is a quick link to get started.
              </p>
              <a href="\${params.actionUrl}" style="display: inline-block; padding: 10px 18px; font-size: 14px; line-height: 20px; font-weight: 500; color: #ffffff; background-color: #18181b; border-radius: 6px; text-decoration: none;">Open your dashboard</a>`,
  })

  return {
    name: "welcome",
    typeName: "WelcomeEmailProps",
    fields: [
      {
        name: "firstName",
        type: "string",
        description: "The recipient's first name.",
        example: "Ada",
      },
      {
        name: "actionUrl",
        type: "string",
        description: "Where the main button should take them.",
        default: "https://example.com",
      },
    ],
    body: `  const firstName = params.firstName?.trim() || "there"
  const actionUrl = params.actionUrl?.trim() || "https://example.com"

  return \`${body.replaceAll("${params.firstName}", "${firstName}").replaceAll("${params.actionUrl}", "${actionUrl}")}\`
`,
  }
}

function otpStarter(): Starter {
  const body = page({
    title: "Your verification code",
    heading: "Your verification code",
    body: `<p style="margin: 0 0 16px; font-size: 15px; line-height: 24px; color: #52525b;">
                Enter this code to finish signing in. It expires in \${params.expiresInMinutes} minutes.
              </p>
              <div style="margin: 0 0 16px; padding: 16px 20px; background-color: #f4f4f5; border: 1px solid #e4e4e7; border-radius: 8px; font-family: ui-monospace, SFMono-Regular, Menlo, monospace; font-size: 30px; line-height: 38px; font-weight: 600; letter-spacing: 0.28em; color: #09090b;">
                \${params.code}
              </div>
              <p style="margin: 0; font-size: 13px; line-height: 20px; color: #71717a;">
                If you did not request this code, you can safely ignore this email.
              </p>`,
  })

  return {
    name: "otp",
    typeName: "OtpEmailProps",
    fields: [
      {
        name: "code",
        type: "string",
        description: "The one-time code shown in the email.",
        example: "482913",
      },
      {
        name: "expiresInMinutes",
        type: "number",
        description: "How long the code stays valid.",
        default: 10,
      },
    ],
    body: `  const code = params.code?.trim() || "000000"
  const expiresInMinutes = params.expiresInMinutes || 10

  return \`${body.replaceAll("${params.code}", "${code}").replaceAll("${params.expiresInMinutes}", "${expiresInMinutes}")}\`
`,
  }
}

function resetPasswordStarter(): Starter {
  const body = page({
    title: "Reset your password",
    heading: `Reset your password, \${params.firstName}`,
    body: `<p style="margin: 0 0 20px; font-size: 15px; line-height: 24px; color: #52525b;">
                We received a request to reset your password. This link expires in \${params.expiresInMinutes} minutes.
              </p>
              <a href="\${params.resetUrl}" style="display: inline-block; padding: 10px 18px; font-size: 14px; line-height: 20px; font-weight: 500; color: #ffffff; background-color: #18181b; border-radius: 6px; text-decoration: none;">Choose a new password</a>
              <p style="margin: 20px 0 0; font-size: 13px; line-height: 20px; color: #71717a;">
                If you did not ask for this, no action is needed.
              </p>`,
  })

  return {
    name: "resetPassword",
    typeName: "ResetPasswordEmailProps",
    fields: [
      {
        name: "firstName",
        type: "string",
        description: "The recipient's first name.",
        example: "Ada",
      },
      {
        name: "resetUrl",
        type: "string",
        description: "The password reset link.",
        default: "https://example.com/reset?token=demo",
      },
      {
        name: "expiresInMinutes",
        type: "number",
        description: "Minutes until the link expires.",
        default: 30,
      },
    ],
    body: `  const firstName = params.firstName?.trim() || "there"
  const resetUrl = params.resetUrl?.trim() || "https://example.com/reset"
  const expiresInMinutes = params.expiresInMinutes || 30

  return \`${body
    .replaceAll("${params.firstName}", "${firstName}")
    .replaceAll("${params.resetUrl}", "${resetUrl}")
    .replaceAll("${params.expiresInMinutes}", "${expiresInMinutes}")}\`
`,
  }
}

function blankStarter(): Starter {
  return {
    name: "hello",
    typeName: "HelloEmailProps",
    fields: [
      { name: "name", type: "string", description: "Who the email is for.", example: "Ada" },
    ],
    body: `  return \`<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="utf-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1" />
  <title>Hello</title>
</head>
<body style="margin: 0; padding: 32px 16px; font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Helvetica, Arial, sans-serif; color: #18181b;">
  <h1 style="margin: 0 0 8px; font-size: 22px; line-height: 30px;">Hello, \${params.name}</h1>
  <p style="margin: 0; font-size: 15px; line-height: 24px; color: #52525b;">Write your email HTML here.</p>
</body>
</html>\`
`,
  }
}

const starterBuilders: Record<TemplateStarterId, () => Starter> = {
  welcome: welcomeStarter,
  otp: otpStarter,
  "reset-password": resetPasswordStarter,
  blank: blankStarter,
}

/** `billing/receipt` gets `receiptEmail` and `ReceiptEmailProps`, not the starter's own names. */
function namedFor(starter: Starter, key: string): Starter {
  const name = pascalCase(templateNameFromPath(key))
  if (/^\d/.test(name) || name.toLowerCase() === starter.name.toLowerCase()) return starter
  return {
    ...starter,
    name: `${name[0].toLowerCase()}${name.slice(1)}Email`,
    typeName: `${name}EmailProps`,
  }
}

function starterContent(id: string, key: string, extension: string) {
  if (!isStarter(id)) {
    throw new TemplateCreateError(`Unknown starter "${id}"`)
  }
  const starter = namedFor(starterBuilders[id](), key)
  return extension === ".ts" ? typescriptSource(starter) : javascriptSource(starter)
}

function typescriptSource({ name, typeName, fields, body }: Starter) {
  const members = fields.map((field) => {
    const tag = field.example === undefined ? "default" : "example"
    return `  /**
   * ${field.description}
   * @${tag} ${JSON.stringify(field[tag])}
   */
  ${field.name}: ${field.type}`
  })
  return `export type ${typeName} = {
${members.join("\n\n")}
}

export default function ${name}(params: ${typeName}) {
${body}}
`
}

/** The examples go in one tag at the end: editors stop reading `@param`s at the first `@example`. */
function javascriptSource({ name, fields, body }: Starter) {
  const params = fields.map((field) => {
    const key = `params.${field.name}`
    const shown = field.default === undefined ? key : `[${key}=${JSON.stringify(field.default)}]`
    return ` * @param {${field.type}} ${shown} ${field.description}`
  })
  const examples = fields
    .filter((field) => field.example !== undefined)
    .map((field) => `${field.name}: ${JSON.stringify(field.example)}`)
  if (examples.length > 0) params.push(` * @example ${name}({ ${examples.join(", ")} })`)
  return `/**
 * @param {object} params
${params.join("\n")}
 */
export default function ${name}(params) {
${body}}
`
}

/** Starters offered for an adapter. The first one is the default. */
export function startersFor(adapter: EmailAdapter) {
  return adapter.name === "ts" ? templateStarters : templateStarters.slice(0, 1)
}

/** `emailfn init otp` gets the code email. Names without a starter get a blank page, where there is one. */
export function starterForName(adapter: EmailAdapter, name: string): string {
  const starters = startersFor(adapter)
  const key = templateNameFromPath(name)
  return (
    starters.find(({ id }) => id === key) ??
    starters.find(({ id }) => id === "blank") ??
    starters[0]
  ).id
}

/** New templates match the folder: `.js` when every template in it is JavaScript. */
function defaultExtension(dir: string, adapter: EmailAdapter) {
  const [first, ...others] = adapter.extensions
  if (others.length === 0 || !existsSync(dir)) return first
  const used = new Set<string | undefined>()
  const visit = (nodes: FileNode[]) => {
    for (const node of nodes) {
      if (node.type === "file") used.add(node.extension)
      else visit(node.children ?? [])
    }
  }
  visit(adapter.scan(dir))
  return used.size > 0 && !used.has(first) ? others[0] : first
}

export function createTemplateFromStarter(
  dir: string,
  name: string,
  starter: string,
  adapter: EmailAdapter
) {
  const key = validateTemplateName(name, adapter.extensions)
  const extension =
    typedExtension(normalizeTemplateKey(name), adapter.extensions) ?? defaultExtension(dir, adapter)
  if (!startersFor(adapter).some((option) => option.id === starter)) {
    throw new TemplateCreateError(`Unknown starter "${starter}"`)
  }
  // Java and C# derive a class name from the file name.
  if (
    (adapter.name === "java" || adapter.name === "csharp") &&
    /^\d/.test(pascalCase(templateNameFromPath(key)))
  ) {
    throw new TemplateCreateError("Start the file name with a letter")
  }
  const content =
    adapter.name === "ts"
      ? starterContent(starter, key, extension)
      : languageStarter(adapter.name, key)
  const target = resolve(dir, `${key}${extension}`)

  const exists = () =>
    new TemplateCreateError(`Template "${key}" already exists`, 409, "TEMPLATE_EXISTS")
  // `welcome.ts` and `welcome.js` would both be "welcome".
  if (adapter.extensions.some((other) => existsSync(resolve(dir, `${key}${other}`)))) throw exists()
  mkdirSync(dirname(target), { recursive: true })

  try {
    writeFileSync(target, content, { flag: "wx" })
  } catch (error) {
    if ((error as NodeJS.ErrnoException)?.code === "EEXIST") {
      throw exists()
    }
    throw error
  }

  return { template: key, path: target }
}
