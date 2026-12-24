import { brand, type Email, html, text as plainText } from "./_layout"

export type WelcomeProps = {
  /** @example "Maya" */
  firstName: string
  /** @example "https://loudwell.example/rooms" */
  link: string
}

const content = ({ firstName, link }: WelcomeProps): Email => ({
  preview: "Your first hour is on us.",
  heading: `You're in, ${firstName}`,
  body: "Pick a room, turn up and play. Amps, drums and mics are already there, and your first hour is on us.",
  button: { label: "Find a room", link },
  note: "Stuck on anything? Reply to this email and a person will answer.",
})

export const subject = () => `Welcome to ${brand.name}`
export const text = (props: WelcomeProps) => plainText(content(props))

export default function welcome(props: WelcomeProps) {
  return html(content(props))
}
