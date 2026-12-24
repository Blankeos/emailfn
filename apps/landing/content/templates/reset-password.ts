import { brand, type Email, html, text as plainText } from "./_layout"

export type ResetPasswordProps = {
  /**
   * How long the link works.
   * @example 30
   */
  minutes: number
  /** @example "https://loudwell.example/reset?token=p9Wd27" */
  link: string
}

const content = ({ minutes, link }: ResetPasswordProps): Email => ({
  preview: `The link works for ${minutes} minutes.`,
  heading: "Set a new password",
  body: `Forgot it? It happens. Use this link in the next ${minutes} minutes to choose another.`,
  button: { label: "Set new password", link },
  note: "If this wasn't you, nothing has changed and your old password still works.",
})

export const subject = () => `Set a new ${brand.name} password`
export const text = (props: ResetPasswordProps) => plainText(content(props))

export default function resetPassword(props: ResetPasswordProps) {
  return html(content(props))
}
