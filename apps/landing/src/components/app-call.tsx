import { For } from "solid-js"

type Props = Record<string, unknown>

/** The code an app would send this email with, using the playground's current values. */
export function AppCall(props: { template: string; values: Props }) {
  const code = () => {
    const name = props.template.replace(/-(\w)/g, (_, letter: string) => letter.toUpperCase())
    return `import ${name}, { subject } from "./emails/${props.template}"

const props = ${literal(props.values)}

await mailer.send({
  to: "ada@example.com",
  subject: subject(props),
  html: ${name}(props),
})`
  }

  return (
    <pre class="overflow-x-auto font-mono text-[13px] leading-[1.7]">
      <For each={tokens(code())}>
        {(token) => <span style={{ color: token.color }}>{token.text}</span>}
      </For>
    </pre>
  )
}

function literal(value: unknown, indent = ""): string {
  const inner = `${indent}  `
  if (Array.isArray(value)) {
    if (value.length === 0) return "[]"
    return `[\n${value.map((item) => `${inner}${inline(item)},\n`).join("")}${indent}]`
  }
  if (typeof value === "object" && value !== null) {
    const lines = Object.entries(value).map(
      ([key, item]) => `${inner}${key}: ${literal(item, inner)},\n`
    )
    return lines.length ? `{\n${lines.join("")}${indent}}` : "{}"
  }
  return JSON.stringify(value)
}

/** List items stay on one line. */
function inline(value: unknown) {
  if (typeof value !== "object" || value === null) return JSON.stringify(value)
  const fields = Object.entries(value).map(([key, item]) => `${key}: ${JSON.stringify(item)}`)
  return `{ ${fields.join(", ")} }`
}

function tokens(code: string) {
  return code
    .split(/("(?:[^"\\]|\\.)*"|\b(?:import|from|const|await)\b|[{}()[\],.:=])/)
    .filter(Boolean)
    .map((text) => ({ text, color: colorOf(text) }))
}

function colorOf(text: string) {
  if (text.startsWith('"')) return "var(--code-token-string)"
  if (/^(?:import|from|const|await)$/.test(text)) return "var(--code-token-keyword)"
  if (/^[{}()[\],.:=]$/.test(text)) return "var(--code-token-punctuation)"
  return undefined
}
