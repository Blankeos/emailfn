/**
 * @param {object} props
 * @param {string} props.name
 * @param {number} props.count
 * @param {boolean} props.subscribed
 * @example welcome({ name: "friend", count: 3, subscribed: true })
 */
export default function welcome(props) {
  const name = props.name.trim().toUpperCase()
  const subscribed = props.subscribed ? "yes" : "no"
  return `<h1>Hello ${name}</h1><p>Count: ${props.count}</p><p>Subscribed: ${subscribed}</p>`
}
