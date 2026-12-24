import { type Email, html, text as plainText } from "./_layout"

export type AnnouncementProps = {
  /** @example "Maya" */
  firstName: string
  /** @example "https://loudwell.example/rooms/late" */
  link: string
  /** @example "https://loudwell.example/unsubscribe" */
  unsubscribe: string
}

const content = ({ firstName, link, unsubscribe }: AnnouncementProps): Email => ({
  preview: "Late slots start this Friday.",
  heading: "Rooms are now open until 2 am",
  body: `You asked, ${firstName}. From this Friday, every room has late slots, and they cost a third less than the evening.`,
  button: { label: "Book a late slot", link },
  unsubscribe,
})

export const subject = () => "Rooms are now open until 2 am"
export const text = (props: AnnouncementProps) => plainText(content(props))

export default function announcement(props: AnnouncementProps) {
  return html(content(props))
}
