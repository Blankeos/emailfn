import { templates } from "@velite"
import { withBasePath } from "@/utils/base-path"
import { brand } from "../../content/templates/_layout"
import layoutSource from "../../content/templates/_layout.ts?raw"

type Props = Record<string, unknown>
type TemplateModule = {
  default: (props: Props) => string
  subject: (props: Props) => string
  text: (props: Props) => string
}

const modules = import.meta.glob<TemplateModule>("../../content/templates/[!_]*.ts", {
  eager: true,
})
const sources = import.meta.glob<string>("../../content/templates/[!_]*.ts", {
  eager: true,
  query: "?raw",
  import: "default",
})

/** Everyday account emails first, then the rest. */
const order = [
  "welcome",
  "sign-in-code",
  "weekly-digest",
  "receipt",
  "team-invite",
  "verify-email",
  "magic-link",
  "reset-password",
  "password-changed",
  "announcement",
]

/** Each page is an `.mdx` file with the title, next to the `.ts` file people copy. */
export const emailTemplates = templates
  .map(({ slugAsParams: slug, title, description, categories }) => {
    const path = `../../content/templates/${slug}.ts`
    const source = sources[path]
    if (!source) throw new Error(`${slug}.mdx needs a ${slug}.ts next to it`)
    const props = exampleProps(source)
    const { html, subject } = renderTemplate(slug, props)
    return {
      slug,
      title,
      description,
      categories: categories ?? [],
      props,
      subject,
      html,
      files: [
        { name: `${slug}.ts`, code: source },
        { name: "_layout.ts", code: layoutSource },
      ],
    }
  })
  .sort((a, b) => rank(a.slug) - rank(b.slug))

export type EmailTemplate = (typeof emailTemplates)[number]

export function renderTemplate(slug: string, props: Props) {
  const template = modules[`../../content/templates/${slug}.ts`]
  return {
    html: withLocalLogo(template.default(props)),
    subject: template.subject(props),
    text: template.text(props),
  }
}

/** The logo's public URL needs the repo's main branch, so previews use the site's own copy. */
export function withLocalLogo(html: string) {
  return html.replaceAll(brand.logo, withBasePath("/loudwell.png"))
}

function rank(slug: string) {
  const index = order.indexOf(slug)
  return index === -1 ? order.length : index
}

/** Reads the same `@example` values that emailfn's viewer starts with. They are written as JSON. */
function exampleProps(source: string): Props {
  const props: Props = {}
  for (const [, comment, name] of source.matchAll(/\/\*\*([\s\S]*?)\*\/\s*(\w+)\??:/g)) {
    const example = comment.split("@example")[1]
    if (example) props[name] = JSON.parse(example.replace(/^\s*\* ?/gm, ""))
  }
  return props
}

/** Mail apps pick the theme from the system. A preview has to pick it itself. */
export function withEmailTheme(html: string, theme: "light" | "dark") {
  return html
    .replaceAll("(prefers-color-scheme: dark)", theme === "dark" ? "all" : "not all")
    .replaceAll("color-scheme: light dark", `color-scheme: ${theme}`)
}
