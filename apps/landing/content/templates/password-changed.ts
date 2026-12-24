import { type Email, html, text as plainText } from "./_layout"

export type PasswordChangedProps = {
  /** @example "12 October, 9:41 pm" */
  when: string
  /** @example "Safari on iPhone" */
  device: string
  /** @example "Leeds, UK" */
  place: string
  /** @example "https://loudwell.example/lock" */
  link: string
}

const content = ({ when, device, place, link }: PasswordChangedProps): Email => ({
  preview: `${when}, ${device}`,
  heading: "Your password was changed",
  body: "If this was you, you're all set. If not, lock your account now and we'll help you get it back.",
  rows: [
    { label: "When", value: when },
    { label: "Device", value: device },
    { label: "Near", value: place },
  ],
  button: { label: "Lock my account", link },
})

export const subject = () => "Your password was changed"
export const text = (props: PasswordChangedProps) => plainText(content(props))

export default function passwordChanged(props: PasswordChangedProps) {
  return html(content(props))
}
