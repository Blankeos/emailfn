import { type Email, html, text as plainText } from "./_layout"

export type TeamInviteProps = {
  /** @example "Maya Okafor" */
  inviter: string
  /** @example "The Late Shift" */
  team: string
  /** @example "https://loudwell.example/join/late-shift" */
  link: string
}

const content = ({ inviter, team, link }: TeamInviteProps): Email => ({
  preview: `${inviter} wants you in the band.`,
  heading: `Join ${team}`,
  body: `${inviter} wants you in the band. You'll see every rehearsal and can book rooms together.`,
  button: { label: "Join the band", link },
  note: `Don't know ${inviter}? You can ignore this invite.`,
})

export const subject = ({ inviter, team }: TeamInviteProps) => `${inviter} invited you to ${team}`
export const text = (props: TeamInviteProps) => plainText(content(props))

export default function teamInvite(props: TeamInviteProps) {
  return html(content(props))
}
