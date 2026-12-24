import { button, card, paragraph } from "../_card"

export type ResetPasswordProps = {
  /** @example "Ada" */
  firstName: string
  /** @example "https://example.com/reset" */
  resetUrl: string
}

export default function resetPassword({ firstName, resetUrl }: ResetPasswordProps) {
  return card(
    `Forgot your password, ${firstName}?`,
    `${paragraph("It happens. Pick a new one and you're back to your coffee.")}
        ${button("Pick a new password", resetUrl)}`
  )
}
