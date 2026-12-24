import { button, colors, layout, smallPrint } from "../_layout"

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
  /** Changes the subject, the headline and the color. */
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

const statuses = {
  paid: { title: "Thanks for your order", color: colors.green },
  shipped: { title: "Your order is on its way", color: colors.blue },
  refunded: { title: "Your money is on its way back", color: colors.plum },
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
  `${statuses[props.status].title} (#${props.orderNumber})`

export const text = (props: ReceiptProps) =>
  [
    `${statuses[props.status].title}, ${props.firstName}`,
    lines(props)
      .map(({ label, value }) => `${label}: ${value}`)
      .join("\n"),
    props.giftNote,
    `View your order: ${orderUrl(props)}`,
    props.showSupport && support,
  ]
    .filter(Boolean)
    .join("\n\n")

function row({ label, value }: { label: string; value: string }, index: number, all: unknown[]) {
  const isTotal = index === all.length - 1
  const top = index === 0 ? "padding: 0 0 14px" : "padding: 14px 0; border-top: 1px solid #dfe4e1"
  const cell = `${top}; font-size: ${isTotal ? 22 : 16}px; ${isTotal ? "font-weight: 700; " : ""}color: #1b211e;`
  return `
          <tr>
            <td class="strong line" style="${cell}">${label}</td>
            <td class="strong line" align="right" style="${cell}">${value}</td>
          </tr>`
}

export default function receipt(props: ReceiptProps) {
  const { title, color } = statuses[props.status]
  const giftNote = props.giftNote
    ? `<p class="strong" style="margin: 0 0 32px; font-size: 22px; line-height: 30px; color: #1b211e;">“${props.giftNote}”</p>`
    : ""

  return layout({
    title: `${title}, ${props.firstName}`,
    aside: `Order ${props.orderNumber}`,
    color,
    body: `${giftNote}<table role="presentation" cellpadding="0" cellspacing="0" width="100%" style="margin: 0 0 28px;">${lines(props).map(row).join("")}
        </table>
        ${button("View your order", orderUrl(props))}
        ${props.showSupport ? smallPrint(support) : ""}`,
  })
}
