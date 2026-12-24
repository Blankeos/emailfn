import { button, layout, paragraph, smallPrint } from "./_layout"

export type WelcomeProps = {
  /** @default "Friend" */
  firstName: string
  /** @example "https://example.com/coffee" */
  shopUrl: string
}

export const subject = ({ firstName }: WelcomeProps) => `Welcome to Northwind, ${firstName}`

export default function welcome({ firstName, shopUrl }: WelcomeProps) {
  return layout({
    title: `Good coffee ahead, ${firstName}`,
    body: `${paragraph("We roast on Mondays and post on Tuesdays, so your bag is never more than a week old.")}
        ${button("Pick your first bag", shopUrl)}
        ${smallPrint("Not sure what you like? Reply and tell us how you make it.")}`,
  })
}
