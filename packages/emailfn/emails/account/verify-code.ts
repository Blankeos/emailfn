import { layout, paragraph, smallPrint } from "../_layout"

export type VerifyCodeProps = {
  /** @example "307 152" */
  code: string
  /**
   * Minutes until the code stops working.
   * @default 10
   */
  expiresIn: number
}

/** The code comes first, so it can be read from the notification. */
export const subject = ({ code }: VerifyCodeProps) => `${code} is your Northwind Coffee code`

export default function verifyCode({ code, expiresIn }: VerifyCodeProps) {
  return layout({
    title: "Confirm it's you",
    body: `${paragraph("Type this code to finish logging in.")}
        <p class="strong" style="margin: 0; font-size: 56px; line-height: 60px; font-weight: 700; letter-spacing: 2px; color: #1b211e;">${code}</p>
        ${smallPrint(`It expires in ${expiresIn} minutes. We never ask for it by phone.`)}`,
  })
}
