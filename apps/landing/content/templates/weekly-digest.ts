import { type Email, html, text as plainText } from "./_layout"

export type Session = { when: string; plan: string; room: string }

const count = (sessions: Session[]) =>
  sessions.length === 1 ? "1 rehearsal" : `${sessions.length} rehearsals`

export type WeeklyDigestProps = {
  /** @example "The Late Shift" */
  team: string
  /**
   * Soonest first.
   * @example [
   *   { "when": "Tuesday, 7 pm", "plan": "New songs, 3 hours", "room": "Room B" },
   *   { "when": "Thursday, 8 pm", "plan": "Full set, 2 hours", "room": "Room B" },
   *   { "when": "Saturday, 11 am", "plan": "Recording, 4 hours", "room": "Live room" }
   * ]
   */
  sessions: Session[]
  /** @example "https://loudwell.example/calendar" */
  link: string
  /** @example "https://loudwell.example/unsubscribe" */
  unsubscribe: string
}

const content = ({ team, sessions = [], link, unsubscribe }: WeeklyDigestProps): Email => ({
  preview: sessions.map((session) => `${session.when} in ${session.room}`).join(", "),
  heading: `${count(sessions)} this week`,
  body: `Here's what ${team} has booked.`,
  rows: sessions.map(({ when, plan, room }) => ({ label: when, detail: plan, value: room })),
  button: { label: "Open calendar", link },
  unsubscribe,
})

export const subject = ({ team, sessions = [] }: WeeklyDigestProps) =>
  `${team}: ${count(sessions)} this week`
export const text = (props: WeeklyDigestProps) => plainText(content(props))

export default function weeklyDigest(props: WeeklyDigestProps) {
  return html(content(props))
}
