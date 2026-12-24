/** Email clients in dark mode use these. The inline styles stay the light version. */
const darkStyles = `
    :root { color-scheme: light dark; }
    @media (prefers-color-scheme: dark) {
      .page { background-color: #141413 !important; }
      .card { background-color: #201f1d !important; }
      .note { background-color: #2b2a27 !important; }
      .strong { color: #f5f4f1 !important; }
      .soft { color: #b9b6ae !important; }
      .line { border-color: #35332f !important; }
      .button { color: #18181b !important; background-color: #f5f4f1 !important; }
    }`

/** The page, card and brand line the shop's emails share. `body` is HTML. */
export function card(title: string, body: string, eyebrow = "") {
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
<body class="page" style="margin: 0; padding: 40px 16px; background-color: #f4f4f5; font-family: Helvetica, Arial, sans-serif;">
  <table class="card" role="presentation" cellpadding="0" cellspacing="0" width="100%" style="max-width: 520px; margin: 0 auto; background-color: #ffffff; border-radius: 10px;">
    <tr>
      <td style="padding: 36px;">
        <p class="strong" style="margin: 0 0 24px; font-size: 14px; font-weight: 700; color: #18181b;">Northwind Coffee</p>
        ${eyebrow}<h1 class="strong" style="margin: 0 0 12px; font-size: 26px; line-height: 32px; color: #09090b;">${title}</h1>
        ${body}
      </td>
    </tr>
  </table>
</body>
</html>`
}

export function paragraph(text: string) {
  return `<p class="soft" style="margin: 0 0 24px; font-size: 15px; line-height: 23px; color: #3f3f46;">${text}</p>`
}

export function button(label: string, url: string) {
  return `<a class="button" href="${url}" style="display: inline-block; padding: 12px 20px; font-size: 14px; font-weight: 600; color: #ffffff; background-color: #18181b; border-radius: 8px; text-decoration: none;">${label}</a>`
}
