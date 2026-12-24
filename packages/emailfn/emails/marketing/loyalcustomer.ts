import footer from "../_footer"
import { button, layout, paragraph } from "../_layout"

export type LoyalCustomerProps = {
  /** @example "Ada" */
  firstName: string
  /**
   * Bags bought so far, out of ten.
   * @example 7
   */
  bags: number
}

const CARD_SIZE = 10

export const subject = ({ bags }: LoyalCustomerProps) =>
  bags >= CARD_SIZE ? "Your next bag is on us" : `${CARD_SIZE - bags} more and one is on us`

function stamp(isFilled: boolean) {
  const fill = isFilled ? "background-color: #1c4a38;" : ""
  return `<td style="padding: 0 6px 6px 0;"><div class="mark${isFilled ? " filled" : ""}" style="height: 40px; border: 2px solid #1c4a38; ${fill}"></div></td>`
}

export default function loyalCustomer({ firstName, bags }: LoyalCustomerProps) {
  const stamps = Array.from({ length: CARD_SIZE }, (_, index) => stamp(index < bags))
  const isFull = bags >= CARD_SIZE

  return layout({
    title: isFull
      ? `The next one is on us, ${firstName}`
      : `${bags} down, ${CARD_SIZE - bags} to go`,
    body: `${paragraph(isFull ? "Your card is full. Pick any bag, any size." : "Every tenth bag is free. Here is your card so far.")}
        <table role="presentation" cellpadding="0" cellspacing="0" width="100%" style="margin: 0 0 28px; table-layout: fixed;">
          <tr>${stamps.slice(0, 5).join("")}</tr>
          <tr>${stamps.slice(5).join("")}</tr>
        </table>
        ${button(isFull ? "Pick your free bag" : "Order the next one", "https://example.com/coffee")}
        ${footer()}`,
  })
}
