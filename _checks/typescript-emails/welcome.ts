export type WelcomeProps = {
  /** @example "friend" */
  name: string

  /** @example 3 */
  count: number

  /** @example true */
  subscribed: boolean
}

export default function Welcome(props: WelcomeProps) {
  const name = props.name.trim().toUpperCase()
  const subscribed = props.subscribed ? "yes" : "no"
  return `<h1>Hello ${name}</h1><p>Count: ${props.count}</p><p>Subscribed: ${subscribed}</p>`
}
