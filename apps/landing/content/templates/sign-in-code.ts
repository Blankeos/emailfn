import { brand, type Email, html, text as plainText } from "./_layout"

export type SignInCodeProps = {
  /** @example "731 064" */
  code: string
  /**
   * How long the code works.
   * @example 10
   */
  minutes: number
}

const content = ({ code, minutes }: SignInCodeProps): Email => ({
  preview: `It works for ${minutes} minutes.`,
  heading: "Here's your code",
  body: `Type it in to finish signing in. It works for ${minutes} minutes.`,
  code,
  note: `Nobody from ${brand.name} will ever ask you for this code.`,
})

export const subject = ({ code }: SignInCodeProps) => `${code} is your ${brand.name} code`
export const text = (props: SignInCodeProps) => plainText(content(props))

export default function signInCode(props: SignInCodeProps) {
  return html(content(props))
}
