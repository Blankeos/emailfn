import { HOME } from "../_partials/brand"

export interface LaunchProps {
  /**
   * Who the email is for.
   * @example "Ana"
   */
  firstName: string
  url?: string
  note?: string | null
  /** @default 1.5 */
  ratio?: number
  tags?: string[]
}

export default async function launch(props: LaunchProps) {
  const { firstName, url = HOME, note, ratio, tags = [] } = props
  return `<p>${firstName}|${url}|${note ?? "none"}|${ratio}|${tags.length}</p>`
}
