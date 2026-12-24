/** Swap these for your own and every email follows. */
export const brand = {
  name: "Loudwell",
  /** An absolute URL to a PNG, twice the size it shows at. Gmail and Outlook don't show SVG. */
  logo: "https://raw.githubusercontent.com/Blankeos/emailfn/main/apps/landing/public/loudwell.png",
  color: "#cc2a63",
  onColor: "#ffffff",
  address: "Loudwell, 12 Canal Street, Leeds",
}

export type Email = {
  /** Shown after the subject in the inbox. */
  preview: string
  heading: string
  body?: string
  /** A one-time code, shown large. */
  code?: string
  rows?: Row[]
  button?: { label: string; link: string }
  /** Small print under everything else. */
  note?: string
  /** Adds the footer that marketing and digest emails need. */
  unsubscribe?: string
}

export type Row = { label: string; detail?: string; value: string; strong?: boolean }

const font = "-apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Helvetica, Arial, sans-serif"

export function html(email: Email) {
  return `<!doctype html>
<html lang="en">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <meta name="color-scheme" content="light dark">
  <meta name="supported-color-schemes" content="light dark">
  <meta name="format-detection" content="telephone=no, date=no, address=no, email=no">
  <title>${escapeHtml(email.heading)}</title>
  <style>
    :root { color-scheme: light dark; supported-color-schemes: light dark; }
    @media (prefers-color-scheme: dark) {
      .page { background-color: #171416 !important; }
      .panel { background-color: #251f22 !important; }
      .ink { color: #f6f0f3 !important; }
      .soft { color: #b0a4aa !important; }
      .line { border-color: #3b3237 !important; }
    }
  </style>
  <!--[if mso]><style>* { font-family: 'Segoe UI', Arial, sans-serif !important; }</style><![endif]-->
</head>
<body class="page" style="margin: 0; padding: 0; background-color: #ffffff; -webkit-text-size-adjust: 100%;">
  <div style="display: none; max-height: 0; overflow: hidden;">${escapeHtml(email.preview)}</div>
  <table role="presentation" class="page" width="100%" cellpadding="0" cellspacing="0" border="0" style="background-color: #ffffff;">
    <tr>
      <td align="center" style="padding: 40px 24px 56px;">
        <!--[if mso]><table role="presentation" width="480" cellpadding="0" cellspacing="0" border="0"><tr><td><![endif]-->
        <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="max-width: 480px; font-family: ${font}; text-align: left;">
          ${[
            header(),
            heading(email.heading),
            email.body && paragraph(email.body),
            email.code && codePanel(email.code),
            email.rows?.length && rowsPanel(email.rows),
            email.button && button(email.button),
            email.note && note(email.note),
            email.unsubscribe && footer(email.unsubscribe),
          ]
            .filter(Boolean)
            .join("\n          ")}
        </table>
        <!--[if mso]></td></tr></table><![endif]-->
      </td>
    </tr>
  </table>
</body>
</html>`
}

/** The same email as plain text, for the `text` part of the message. */
export function text(email: Email) {
  return [
    email.heading,
    email.body,
    email.code,
    email.rows
      ?.map(({ label, detail, value }) => `${detail ? `${label} (${detail})` : label}: ${value}`)
      .join("\n"),
    email.button && `${email.button.label}: ${email.button.link}`,
    email.note,
    email.unsubscribe ? `${brand.address}\nUnsubscribe: ${email.unsubscribe}` : brand.name,
  ]
    .filter(Boolean)
    .join("\n\n")
}

/** The name is real text, so it still shows when images are blocked. */
function header() {
  return `<tr><td style="padding: 0 0 36px;"><table role="presentation" cellpadding="0" cellspacing="0" border="0"><tr>
            <td style="padding: 0 10px 0 0;"><img src="${brand.logo}" width="24" height="24" alt="" style="display: block; border: 0;"></td>
            <td class="ink" style="font-size: 17px; line-height: 24px; font-weight: 700; letter-spacing: -0.2px; color: #1c1619;">${escapeHtml(brand.name)}</td>
          </tr></table></td></tr>`
}

function heading(value: string) {
  return `<tr><td><h1 class="ink" style="margin: 0; font-size: 30px; line-height: 36px; font-weight: 700; letter-spacing: -0.6px; color: #1c1619; word-break: break-word;">${escapeHtml(value)}</h1></td></tr>`
}

function paragraph(value: string) {
  return `<tr><td style="padding: 12px 0 0;"><p class="ink" style="margin: 0; font-size: 17px; line-height: 26px; color: #1c1619; word-break: break-word;">${escapeHtml(value)}</p></td></tr>`
}

function codePanel(code: string) {
  return `<tr><td style="padding: 28px 0 0;"><table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0"><tr>
            <td class="panel ink" align="center" style="padding: 24px 12px; background-color: #f7f2f4; border-radius: 14px; font-size: 38px; line-height: 44px; font-weight: 700; letter-spacing: 8px; text-indent: 8px; color: #1c1619;">${escapeHtml(code)}</td>
          </tr></table></td></tr>`
}

function rowsPanel(rows: Row[]) {
  const lines = rows.map((row, index) => {
    const line = index === 0 ? "" : "border-top: 1px solid #e8dfe3; "
    const weight = row.strong ? 700 : 500
    const detail = row.detail
      ? `<div class="soft" style="font-size: 14px; line-height: 20px; font-weight: 400; color: #75696f;">${escapeHtml(row.detail)}</div>`
      : ""
    return `<tr>
              <td class="line ink" valign="top" style="${line}padding: 14px 16px 14px 0; font-size: 16px; line-height: 22px; font-weight: ${weight}; color: #1c1619; word-break: break-word;">${escapeHtml(row.label)}${detail}</td>
              <td class="line ink" valign="top" align="right" style="${line}padding: 14px 0; font-size: 16px; line-height: 22px; font-weight: ${row.strong ? 700 : 400}; color: #1c1619;">${escapeHtml(row.value)}</td>
            </tr>`
  })
  return `<tr><td style="padding: 28px 0 0;"><table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0"><tr>
            <td class="panel" style="padding: 6px 20px; background-color: #f7f2f4; border-radius: 14px;"><table width="100%" cellpadding="0" cellspacing="0" border="0">
            ${lines.join("\n            ")}
            </table></td>
          </tr></table></td></tr>`
}

/** The color sits on the cell, because Outlook ignores padding on links. */
function button({ label, link }: { label: string; link: string }) {
  return `<tr><td style="padding: 28px 0 0;"><table role="presentation" cellpadding="0" cellspacing="0" border="0"><tr>
            <td bgcolor="${brand.color}" style="background-color: ${brand.color}; border-radius: 24px; mso-padding-alt: 14px 24px;"><a href="${escapeHtml(link)}" style="display: inline-block; padding: 14px 24px; font-size: 16px; line-height: 20px; font-weight: 600; color: ${brand.onColor}; text-decoration: none;">${escapeHtml(label)}</a></td>
          </tr></table></td></tr>`
}

function note(value: string) {
  return `<tr><td style="padding: 32px 0 0;"><p class="soft" style="margin: 0; font-size: 14px; line-height: 21px; color: #75696f; word-break: break-word;">${escapeHtml(value)}</p></td></tr>`
}

function footer(unsubscribe: string) {
  return `<tr><td style="padding: 48px 0 0;"><p class="soft" style="margin: 0; font-size: 13px; line-height: 20px; color: #75696f;">${escapeHtml(brand.address)}<br><a class="soft" href="${escapeHtml(unsubscribe)}" style="color: #75696f; text-decoration: underline;">Unsubscribe</a></p></td></tr>`
}

const entities: Record<string, string> = {
  "&": "&amp;",
  "<": "&lt;",
  ">": "&gt;",
  '"': "&quot;",
  "'": "&#39;",
}

function escapeHtml(value: string) {
  return value.replace(/[&<>"']/g, (character) => entities[character])
}
