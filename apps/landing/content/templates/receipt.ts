import { brand, type Email, html, text as plainText } from "./_layout"

export type Item = { name: string; detail: string; price: string }

export type ReceiptProps = {
  /** @example "LW-2048" */
  number: string
  /** @example "14 October" */
  paidOn: string
  /** @example "Visa ending 4242" */
  card: string
  /**
   * Prices already have their currency.
   * @example [
   *   { "name": "Room B", "detail": "Tuesday, 7 to 10 pm", "price": "£54.00" },
   *   { "name": "Drum mics", "detail": "Set of 5", "price": "£12.00" }
   * ]
   */
  items: Item[]
  /** @example "£66.00" */
  total: string
  /** @example "https://loudwell.example/receipts/LW-2048" */
  link: string
}

const content = ({ number, paidOn, card, items = [], total, link }: ReceiptProps): Email => ({
  preview: `${total} on ${card}`,
  heading: "Thanks for playing",
  body: `We charged ${total} to your ${card} on ${paidOn}.`,
  rows: [
    ...items.map(({ name, detail, price }) => ({ label: name, detail, value: price })),
    { label: "Total", value: total, strong: true },
  ],
  button: { label: "View receipt", link },
  note: `Receipt ${number}. Something not right? Reply and we'll sort it out.`,
})

export const subject = ({ total }: ReceiptProps) => `Your ${brand.name} receipt, ${total}`
export const text = (props: ReceiptProps) => plainText(content(props))

export default function receipt(props: ReceiptProps) {
  return html(content(props))
}
