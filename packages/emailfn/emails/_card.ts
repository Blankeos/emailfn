/** The page, card and brand line the shop's emails share. `body` is HTML. */
export function card(title: string, body: string) {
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
        <h1 style="margin: 0 0 12px; font-size: 26px; line-height: 32px; color: #09090b;">${title}</h1>
        ${body}
      </td>
    </tr>
  </table>
</body>
</html>`
}

export function paragraph(text: string) {
  return `<p style="margin: 0 0 24px; font-size: 15px; line-height: 23px; color: #3f3f46;">${text}</p>`
}

export function button(label: string, url: string) {
  return `<a href="${url}" style="display: inline-block; padding: 12px 20px; font-size: 14px; font-weight: 600; color: #ffffff; background-color: #18181b; border-radius: 8px; text-decoration: none;">${label}</a>`
}
