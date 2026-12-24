import { button, card, paragraph } from "../_card"

export type InviteProps = {
  /** @example "Grace" */
  invitedBy: string
  /** Sets what the new person can do. */
  role: "barista" | "manager"
  /** @example "https://example.com/invite" */
  inviteUrl: string
}

export default function invite({ invitedBy, role, inviteUrl }: InviteProps) {
  return card(
    `${invitedBy} added you to the team`,
    `${paragraph(`You'll join Northwind Coffee as a ${role}.`)}
        ${button("Set up your account", inviteUrl)}`
  )
}
