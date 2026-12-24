import { button, colors, layout, paragraph, smallPrint } from "../_layout"

export type InviteProps = {
  /** @example "Grace" */
  invitedBy: string
  /** Sets what the new person can do. */
  role: "barista" | "manager"
  /** @example "https://example.com/invite" */
  inviteUrl: string
}

const duties = {
  barista: "You'll see the rota, swap shifts and check stock.",
  manager: "You'll plan the rota, order beans and add people.",
}

export const subject = ({ invitedBy }: InviteProps) => `${invitedBy} added you to Northwind Coffee`

export default function invite({ invitedBy, role, inviteUrl }: InviteProps) {
  return layout({
    title: `${invitedBy} added you to the team`,
    color: colors.blue,
    body: `${paragraph(`You're joining as a ${role}. ${duties[role]}`)}
        ${button("Set up your account", inviteUrl)}
        ${smallPrint("The invite works for seven days.")}`,
  })
}
