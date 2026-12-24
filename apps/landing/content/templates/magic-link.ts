import { brand, type Email, html, text as plainText } from "./_layout"

export type MagicLinkProps = {
  /**
   * How long the link works.
   * @example 15
   */
  minutes: number
  /** @example "https://loudwell.example/sign-in?token=h3Kx60" */
  link: string
}

const content = ({ minutes, link }: MagicLinkProps): Email => ({
  preview: `Works once, for ${minutes} minutes.`,
  heading: `Sign in to ${brand.name}`,
  body: `No password needed. The link works once, for the next ${minutes} minutes.`,
  button: { label: "Sign in", link },
  note: "If you didn't try to sign in, you can delete this. Nobody gets in without the link.",
})

export const subject = () => `Sign in to ${brand.name}`
export const text = (props: MagicLinkProps) => plainText(content(props))

export default function magicLink(props: MagicLinkProps) {
  return html(content(props))
}
