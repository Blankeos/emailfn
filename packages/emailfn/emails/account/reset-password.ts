import { button, layout, paragraph, smallPrint } from "../_layout"

export type ResetPasswordProps = {
  /** @example "Ada" */
  firstName: string
  /** @example "https://example.com/reset" */
  resetUrl: string
}

export const subject = () => "Pick a new password"

export default function resetPassword({ firstName, resetUrl }: ResetPasswordProps) {
  return layout({
    title: `Forgot your password, ${firstName}?`,
    body: `${paragraph("It happens. The button works once, for the next hour.")}
        ${button("Pick a new password", resetUrl)}
        ${smallPrint("Didn't ask for this? Ignore it and your password stays the same.")}`,
  })
}
