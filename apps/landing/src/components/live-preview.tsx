import { edit, lines } from "virtual:live-preview/code"
import editedWelcome from "virtual:live-preview/welcome.ts"
import { createSignal, For, type JSX, onCleanup, onMount, Show } from "solid-js"
import { useThemeContext } from "@/contexts/theme.context"
import { cn } from "@/utils/cn"
import { emailTemplates, withEmailTheme, withLocalLogo } from "@/utils/email-templates"

const TYPING_MS = 70

const welcome = emailTemplates.find((template) => template.slug === "welcome")
if (!welcome) throw new Error("The live preview needs the welcome template")
const before = welcome.html
const after = withLocalLogo(editedWelcome(welcome.props as Parameters<typeof editedWelcome>[0]))

/**
 * Types one change into the welcome template, saves it, and the email follows. Both emails come from
 * running the template: the real file, and the same file with the change. It plays once, when
 * the email scrolls into view. Without JavaScript, or with reduced motion, it shows the saved result.
 */
export function LivePreview() {
  let email!: HTMLDivElement
  const [typed, setTyped] = createSignal(edit.to)
  const [isSaved, setIsSaved] = createSignal(true)
  const [isUpdated, setIsUpdated] = createSignal(true)
  const [isPlaying, setIsPlaying] = createSignal(false)
  let timer: ReturnType<typeof setTimeout> | undefined
  let run = 0

  const reducedMotion = () => window.matchMedia("(prefers-reduced-motion: reduce)").matches

  function reset() {
    setTyped(edit.from)
    setIsSaved(true)
    setIsUpdated(false)
  }

  async function play() {
    const current = ++run
    clearTimeout(timer)
    const wait = (ms: number) =>
      new Promise<boolean>((resolve) => {
        timer = setTimeout(() => resolve(current === run), ms)
      })

    reset()
    setIsPlaying(true)
    if (!(await wait(900))) return
    setIsSaved(false)
    if (!reducedMotion()) {
      for (let length = edit.from.length - 1; length >= 0; length--) {
        setTyped(edit.from.slice(0, length))
        if (!(await wait(TYPING_MS / 2))) return
      }
      for (let length = 1; length <= edit.to.length; length++) {
        setTyped(edit.to.slice(0, length))
        if (!(await wait(TYPING_MS))) return
      }
    }
    setTyped(edit.to)
    if (!(await wait(700))) return
    setIsSaved(true)
    if (!(await wait(150))) return
    setIsUpdated(true)
    setIsPlaying(false)
  }

  onMount(() => {
    if (reducedMotion()) return
    reset()
    const observer = new IntersectionObserver(
      ([entry]) => {
        if (!entry.isIntersecting) return
        observer.disconnect()
        void play()
      },
      { threshold: 0.5 }
    )
    observer.observe(email)
    onCleanup(() => observer.disconnect())
  })
  onCleanup(() => {
    run++
    clearTimeout(timer)
  })

  return (
    <div>
      <div class="flex flex-wrap items-end justify-between gap-x-8 gap-y-3">
        <div>
          <h2 class="title">Live preview.</h2>
          <p class="mt-4 text-muted-foreground leading-relaxed">
            Save the file and the email updates.
          </p>
        </div>
        <button
          type="button"
          onClick={() => void play()}
          class="rounded text-muted-foreground text-sm underline-offset-4 outline-none transition-colors hover:text-foreground hover:underline focus-visible:ring-2 focus-visible:ring-ring"
        >
          Replay the demo
        </button>
      </div>

      <figure
        aria-label={`Demo: changing “${edit.from}” to “${edit.to}” in welcome.ts updates the email on save`}
        class="surface mt-8 grid overflow-hidden rounded-3xl md:mt-12 lg:grid-cols-2"
      >
        <div class="min-w-0 pt-5 pb-6 md:pt-7 lg:pb-8">
          <div class="flex items-center justify-between px-6 font-mono text-[13px] text-muted-foreground md:px-8">
            welcome.ts
            <span
              class={cn(
                "font-sans transition-opacity duration-150",
                !isSaved() && "text-foreground"
              )}
            >
              {isSaved() ? "Saved" : "Unsaved"}
            </span>
          </div>
          <pre class="mt-4 font-mono text-[13px] leading-[1.7]">
            <For each={lines}>
              {(line) => <CodeLine line={line} typed={typed()} isPlaying={isPlaying()} />}
            </For>
          </pre>
        </div>

        <div
          ref={email}
          class="relative mx-3 h-[21rem] overflow-hidden rounded-t-2xl bg-card shadow-sheet md:mx-6 lg:mt-6 lg:mr-6 lg:ml-0 lg:h-[22rem]"
        >
          <EmailFrame html={before} isShown={!isUpdated()} />
          <EmailFrame html={after} isShown={isUpdated()} />
        </div>
      </figure>
    </div>
  )
}

/** Long lines wrap under their own indent, the way an editor wraps them. A character is 0.6em. */
function CodeLine(props: {
  line: { text: string; color?: string }[]
  typed: string
  isPlaying: boolean
}) {
  const indent = () => /^\s*/.exec(props.line.map((token) => token.text).join(""))?.[0].length ?? 0
  const isEdited = () => props.line.some((token) => token.text.includes(edit.from))
  return (
    <code
      class={cn(
        "mx-3 block whitespace-pre-wrap break-words px-3 md:mx-4 md:px-4",
        isEdited() && "rounded-md bg-accent"
      )}
      style={{ "--hang": `${(indent() + 2) * 0.6}em` } as JSX.CSSProperties}
    >
      <span class="block pl-[var(--hang)] -indent-[var(--hang)]">
        <For each={props.line}>
          {(token) => (
            <span style={{ color: token.color }}>
              <Show when={token.text.includes(edit.from)} fallback={token.text}>
                {token.text.split(edit.from)[0]}
                {props.typed}
                <Show when={props.isPlaying}>
                  <span class="-mr-0.5 inline-block h-[1.2em] w-0.5 bg-foreground align-text-bottom" />
                </Show>
                {token.text.split(edit.from)[1]}
              </Show>
            </span>
          )}
        </For>
      </span>
    </code>
  )
}

function EmailFrame(props: { html: string; isShown: boolean }) {
  const { inferredTheme } = useThemeContext()
  return (
    <iframe
      title="Welcome email"
      sandbox="allow-same-origin"
      srcdoc={withEmailTheme(props.html, inferredTheme())}
      loading="lazy"
      tabIndex={-1}
      aria-hidden="true"
      class={cn(
        "pointer-events-none absolute top-0 left-0 h-[125%] w-[125%] origin-top-left scale-[0.8] lg:size-full lg:scale-100",
        !props.isShown && "invisible"
      )}
    />
  )
}
