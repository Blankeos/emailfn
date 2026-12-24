/** The label at the top of every email. White text has to stay readable on it. */
export const colors = { green: "#1c4a38", blue: "#1f4470", plum: "#5a3558" }

/** Email clients in dark mode use these. The inline styles stay the light version. */
const darkStyles = `
    :root { color-scheme: light dark; }
    @media (prefers-color-scheme: dark) {
      .page { background-color: #131514 !important; }
      .strong { color: #f1f4f2 !important; }
      .soft { color: #a7b0ab !important; }
      .line { border-color: #2f3532 !important; }
      .button { color: #131514 !important; background-color: #f1f4f2 !important; }
      .mark { border-color: #f1f4f2 !important; }
      .filled { background-color: #f1f4f2 !important; }
    }`

export type Layout = {
  title: string
  /** HTML under the label. */
  body: string
  color?: string
  /** Top right of the label, like an order number. */
  aside?: string
}

/** Northwind Coffee's emails: a full-width label, like the one on the bag, then plain text. */
export function layout({ title, body, color = colors.green, aside = "" }: Layout) {
  return `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="utf-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1" />
  <meta name="color-scheme" content="light dark" />
  <title>${title}</title>
  <style>${darkStyles}
  </style>
</head>
<body class="page" style="margin: 0; padding: 0; background-color: #ffffff; font-family: Helvetica, Arial, sans-serif;">
  <table role="presentation" cellpadding="0" cellspacing="0" width="100%">
    <tr>
      <td align="center" style="padding: 28px 24px 32px; background-color: ${color};">
        <table role="presentation" cellpadding="0" cellspacing="0" width="100%" style="max-width: 520px; text-align: left;">
          <tr>
            <td style="font-size: 14px; font-weight: 700; color: #ffffff;">Northwind Coffee</td>
            <td align="right" style="font-size: 14px; color: #ffffff;">${aside}</td>
          </tr>
          <tr>
            <td colspan="2" style="padding-top: 72px;">
              <h1 style="margin: 0; font-size: 40px; line-height: 42px; letter-spacing: -1.2px; color: #ffffff;">${title}</h1>
            </td>
          </tr>
        </table>
      </td>
    </tr>
    <tr>
      <td class="page" align="center" style="padding: 32px 24px 56px; background-color: #ffffff;">
        <table role="presentation" cellpadding="0" cellspacing="0" width="100%" style="max-width: 520px; text-align: left;">
          <tr>
            <td>
        ${body}
            </td>
          </tr>
        </table>
      </td>
    </tr>
  </table>
</body>
</html>`
}

export function paragraph(text: string) {
  return `<p class="strong" style="margin: 0 0 28px; font-size: 17px; line-height: 26px; color: #1b211e;">${text}</p>`
}

export function smallPrint(text: string) {
  return `<p class="soft" style="margin: 28px 0 0; font-size: 14px; line-height: 21px; color: #5d6762;">${text}</p>`
}

export function button(label: string, url: string) {
  return `<a class="button" href="${url}" style="display: inline-block; padding: 15px 22px; font-size: 15px; font-weight: 700; color: #ffffff; background-color: #1b211e; text-decoration: none;">${label}</a>`
}
