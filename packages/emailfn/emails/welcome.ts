/**
 * @default "Friend"
 */
export type WelcomeEmailProps = {
  /** @default "Friend" */
  firstName: string
}

export default function (params: WelcomeEmailProps) {
  const firstName = params.firstName?.trim() || "Friend"

  return `
<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="utf-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1" />
  <title>Welcome</title>
</head>
<body style="margin: 0; padding: 0; background-color: #fafafa; font-family: ui-sans-serif, system-ui, -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Helvetica, Arial, sans-serif;">
  <table role="presentation" cellpadding="0" cellspacing="0" border="0" width="100%" style="background-color: #fafafa; padding: 40px 16px;">
    <tr>
      <td align="center">
        <table role="presentation" cellpadding="0" cellspacing="0" border="0" width="100%" style="max-width: 560px; background-color: #ffffff; border-radius: 8px; border: 1px solid #e4e4e7;">
          <tr>
            <td style="padding: 24px 24px 0;">
              <p style="margin: 0; font-size: 14px; font-weight: 500; color: #18181b;">Emailfn</p>
            </td>
          </tr>
          <tr>
            <td style="padding: 20px 24px 0;">
              <h1 style="margin: 0 0 8px; font-size: 20px; line-height: 28px; font-weight: 600; letter-spacing: -0.02em; color: #09090b;">Welcome, ${firstName}</h1>
              <p style="margin: 0; font-size: 14px; line-height: 22px; color: #71717a;">
                You can develop and preview email templates locally. Each file exports a function that returns HTML; the viewer renders it with your props and reloads on save.
              </p>
            </td>
          </tr>
          <tr>
            <td style="padding: 20px 24px 0;">
              <table role="presentation" cellpadding="0" cellspacing="0" border="0" width="100%" style="border: 1px solid #e4e4e7; border-radius: 6px;">
                <tr>
                  <td style="padding: 12px 14px; border-bottom: 1px solid #f4f4f5;">
                    <p style="margin: 0; font-size: 13px; line-height: 20px; color: #3f3f46;"><span style="color: #a1a1aa;">1.</span> Start the dev server with <span style="font-family: ui-monospace, SFMono-Regular, Menlo, monospace; font-size: 12px; color: #18181b;">emailfn dev</span></p>
                  </td>
                </tr>
                <tr>
                  <td style="padding: 12px 14px; border-bottom: 1px solid #f4f4f5;">
                    <p style="margin: 0; font-size: 13px; line-height: 20px; color: #3f3f46;"><span style="color: #a1a1aa;">2.</span> Adjust template props in the sidebar</p>
                  </td>
                </tr>
                <tr>
                  <td style="padding: 12px 14px;">
                    <p style="margin: 0; font-size: 13px; line-height: 20px; color: #3f3f46;"><span style="color: #a1a1aa;">3.</span> Use the rendered HTML in your send pipeline</p>
                  </td>
                </tr>
              </table>
            </td>
          </tr>
          <tr>
            <td style="padding: 24px 24px 28px;">
              <a href="http://localhost:3000" style="display: inline-block; padding: 8px 16px; font-size: 14px; line-height: 20px; font-weight: 500; color: #fafafa; background-color: #18181b; border-radius: 6px; text-decoration: none;">Get started</a>
            </td>
          </tr>
        </table>
        <p style="margin: 16px 0 0; font-size: 12px; line-height: 16px; color: #a1a1aa;">Emailfn · transactional email development</p>
      </td>
    </tr>
  </table>
</body>
</html>
`
}
