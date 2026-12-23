export type ReceiptProps = {
  /** @example "Ada" */
  firstName: string
  /** @example 1042 */
  orderNumber: number
  /** Changes the headline and the status color. */
  status: "paid" | "shipped" | "refunded"
  /** @example 48.5 */
  total: number
  /** Shown above the button when set. */
  giftNote?: string
  /** @default true */
  showSupport: boolean
}

const headlines = {
  paid: { title: "Thanks for your order", color: "#1d4ed8", label: "Payment received" },
  shipped: { title: "Your order is on its way", color: "#15803d", label: "Shipped" },
  refunded: { title: "Your refund is complete", color: "#b45309", label: "Refunded" },
}

function row(label: string, value: string) {
  return `
          <tr>
            <td style="padding: 12px 0; border-bottom: 1px solid #e4e4e7; font-size: 14px; color: #52525b;">${label}</td>
            <td align="right" style="padding: 12px 0; border-bottom: 1px solid #e4e4e7; font-size: 14px; font-weight: 600; color: #18181b;">${value}</td>
          </tr>`
}

export default function receipt(props: ReceiptProps) {
  const { title, color, label } = headlines[props.status]
  const giftNote = props.giftNote
    ? `<p style="margin: 0 0 28px; padding: 16px; background-color: #f4f4f5; border-radius: 8px; font-size: 14px; line-height: 22px; color: #3f3f46;">${props.giftNote}</p>`
    : ""
  const support = props.showSupport
    ? `<p style="margin: 28px 0 0; font-size: 13px; line-height: 20px; color: #71717a;">Something wrong? Reply to this email and we will sort it out.</p>`
    : ""

  return `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="utf-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1" />
  <title>${title}</title>
</head>
<body style="margin: 0; padding: 40px 16px; background-color: #f4f4f5; font-family: Helvetica, Arial, sans-serif;">
  <table role="presentation" cellpadding="0" cellspacing="0" width="100%" style="max-width: 520px; margin: 0 auto; background-color: #ffffff; border-radius: 10px;">
    <tr>
      <td style="padding: 36px;">
        <p style="margin: 0 0 24px; font-size: 14px; font-weight: 700; color: #18181b;">Northwind Coffee</p>
        <p style="margin: 0 0 8px; font-size: 13px; font-weight: 700; color: ${color};">${label}</p>
        <h1 style="margin: 0 0 12px; font-size: 26px; line-height: 32px; color: #09090b;">${title}, ${props.firstName}</h1>
        <table role="presentation" cellpadding="0" cellspacing="0" width="100%" style="margin: 20px 0 28px;">${row("Order", `#${props.orderNumber}`)}${row("House blend, 1 kg", `$${(props.total - 6).toFixed(2)}`)}${row("Shipping", "$6.00")}${row("Total", `$${props.total.toFixed(2)}`)}
        </table>
        ${giftNote}
        <a href="https://example.com/orders/${props.orderNumber}" style="display: inline-block; padding: 12px 20px; font-size: 14px; font-weight: 600; color: #ffffff; background-color: #18181b; border-radius: 8px; text-decoration: none;">View your order</a>
        ${support}
      </td>
    </tr>
  </table>
</body>
</html>`
}
