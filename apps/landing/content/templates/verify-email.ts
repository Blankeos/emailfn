import { brand, type Email, html, text as plainText } from "./_layout"

export type VerifyEmailProps = {
  /**
   * How long the link works.
   * @example 24
   */
  hours: number
  /** @example "https://loudwell.example/verify?token=c4Rt81" */
  link: string
}

const content = ({ hours, link }: VerifyEmailProps): Email => ({
  preview: "One tap and your account is ready.",
  heading: "Confirm your email",
  body: `This is where we'll send your bookings and door codes. The link works for ${hours} hours.`,
  button: { label: "Confirm email", link },
  note: `Didn't sign up for ${brand.name}? You can delete this.`,
})

export const subject = () => "Confirm your email"
export const text = (props: VerifyEmailProps) => plainText(content(props))

export default function verifyEmail(props: VerifyEmailProps) {
  return html(content(props))
}
