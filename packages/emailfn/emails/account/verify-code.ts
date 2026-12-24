import { card, paragraph } from "../_card"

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
  return card(
    "Confirm it's you",
    `${paragraph(`Type this code to finish logging in. It expires in ${expiresIn} minutes.`)}
        <p class="strong" style="margin: 0; font-size: 34px; font-weight: 700; letter-spacing: 3px; color: #09090b;">${code}</p>`
  )
}
