import { button, card } from "../_card"

export type ReceiptItem = {
  /** @example "Filter papers" */
  name: string
  /** @example 1 */
  quantity: number
  /**
   * For one.
   * @example 4.5
   */
  price: number
}

export type ReceiptProps = {
  /** @example "Ada" */
  firstName: string
  /** @example 1042 */
  orderNumber: number
  /** Changes the subject, the headline and the status color. */
  status: "paid" | "shipped" | "refunded"
  /**
   * What was ordered.
   * @example
   * [
   *   { name: "House blend, 1 kg", quantity: 1, price: 24 },
   *   { name: "Ceramic dripper", quantity: 2, price: 9.25 },
   * ]
   */
  items: ReceiptItem[]
  /** @example 6 */
  shipping: number
  /** Shown above the button when set. */
  giftNote?: string
  /** @default true */
  showSupport: boolean
}

const headlines = {
  paid: { title: "Thanks for your order", color: "#3b7de0", label: "Payment received" },
  shipped: { title: "Your order is on its way", color: "#2b9a57", label: "Shipped" },
  refunded: { title: "Your refund is complete", color: "#c4781b", label: "Refunded" },
}

const support = "Something wrong? Reply to this email and we will sort it out."
const orderUrl = (props: ReceiptProps) => `https://example.com/orders/${props.orderNumber}`
const money = (amount: number) => `$${amount.toFixed(2)}`

function lines({ items, shipping }: ReceiptProps) {
  const subtotal = items.reduce((sum, item) => sum + item.quantity * item.price, 0)
  return [
    ...items.map(({ name, quantity, price }) => ({
      label: quantity > 1 ? `${name} × ${quantity}` : name,
      value: money(quantity * price),
    })),
    { label: "Shipping", value: money(shipping) },
    { label: "Total", value: money(subtotal + shipping) },
  ]
}

export const subject = (props: ReceiptProps) =>
  `${headlines[props.status].title} (#${props.orderNumber})`

export const text = (props: ReceiptProps) =>
  [
    `${headlines[props.status].title}, ${props.firstName}`,
    lines(props)
      .map(({ label, value }) => `${label}: ${value}`)
      .join("\n"),
    props.giftNote,
    `View your order: ${orderUrl(props)}`,
    props.showSupport && support,
  ]
    .filter(Boolean)
    .join("\n\n")

function row({ label, value }: { label: string; value: string }) {
  return `
          <tr>
            <td class="soft line" style="padding: 12px 0; border-bottom: 1px solid #e4e4e7; font-size: 14px; color: #52525b;">${label}</td>
            <td class="strong line" align="right" style="padding: 12px 0; border-bottom: 1px solid #e4e4e7; font-size: 14px; font-weight: 600; color: #18181b;">${value}</td>
          </tr>`
}

export default function receipt(props: ReceiptProps) {
  const { title, color, label } = headlines[props.status]
  const giftNote = props.giftNote
    ? `<p class="note soft" style="margin: 0 0 28px; padding: 16px; background-color: #f4f4f5; border-radius: 8px; font-size: 14px; line-height: 22px; color: #3f3f46;">${props.giftNote}</p>`
    : ""
  const supportLine = props.showSupport
    ? `<p class="soft" style="margin: 28px 0 0; font-size: 13px; line-height: 20px; color: #71717a;">${support}</p>`
    : ""

  return card(
    `${title}, ${props.firstName}`,
    `<table role="presentation" cellpadding="0" cellspacing="0" width="100%" style="margin: 20px 0 28px;">${lines(props).map(row).join("")}
        </table>
        ${giftNote}
        ${button("View your order", orderUrl(props))}
        ${supportLine}`,
    `<p style="margin: 0 0 8px; font-size: 13px; font-weight: 700; color: ${color};">${label}</p>
        `
  )
}
