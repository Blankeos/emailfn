import { lines, type Token } from "virtual:live-preview/code"
import welcomeEmail, { words as liveWords } from "virtual:live-preview/welcome.ts"
import { createEffect, createSignal, For, type JSX, on, onCleanup, Show } from "solid-js"
import { IconPause, IconPlay } from "@/assets/icons"
import { EmailFrame } from "@/components/email-frame"
import { cn } from "@/utils/cn"
import { emailTemplates, withLocalLogo } from "@/utils/email-templates"
import { useAutoplay } from "@/utils/use-autoplay"

type Word = keyof typeof liveWords
type Frame = { words: Record<Word, string>; editing: Word; ms: number }

const REST_MS = 1700
const DELETE_MS = 40
const TYPE_MS = 85

/** The last edits bring back the first words, so the loop has no seam. */
const start = { ...liveWords }
const edits: { word: Word; to: string }[] = [
  { word: "heading", to: "Turn it up" },
  { word: "button", to: "Book" },
  { word: "heading", to: "Plug in" },
  { word: "button", to: start.button },
  { word: "heading", to: start.heading },
]
const frames = typeOut()

/** Every keystroke of the loop. */
function typeOut() {
  const result: Frame[] = [{ words: start, editing: edits[0].word, ms: REST_MS }]
  for (const { word, to } of edits) {
    const { words } = result[result.length - 1]
    const from = words[word]
    const add = (text: string, ms: number) =>
      result.push({ words: { ...words, [word]: text }, editing: word, ms })
    // The cursor moves here first.
    add(from, 500)
    for (let length = from.length - 1; length >= 0; length--) add(from.slice(0, length), DELETE_MS)
    for (let length = 1; length <= to.length; length++) add(to.slice(0, length), TYPE_MS)
    result[result.length - 1].ms = REST_MS
  }
  // The last frame is the first one again.
  return result.slice(1)
}

const welcome = emailTemplates.find((template) => template.slug === "welcome")
if (!welcome) throw new Error("The live preview needs the welcome template")
const props = welcome.props as Parameters<typeof welcomeEmail>[0]
const original = welcome.html

function render(words: Record<Word, string>) {
  Object.assign(liveWords, words)
  return withLocalLogo(welcomeEmail(props))
}

/**
 * Types over words in the welcome template, and the email follows every keystroke by running it
 * again. (The real viewer updates on save.) It loops while on screen until paused. Without
 * JavaScript, or with reduced motion, it stands still until someone presses Play.
 */
export function LivePreview() {
  let figure!: HTMLElement
  let frame: HTMLIFrameElement | undefined
  const [index, setIndex] = createSignal(frames.length - 1)
  const [hasPlayed, setHasPlayed] = createSignal(false)
  const { isPlaying, isRunning, toggle } = useAutoplay(() => figure, 0.35)
  const current = () => frames[index()]

  createEffect(() => {
    if (!isRunning()) return
    setHasPlayed(true)
    const timer = setTimeout(() => setIndex((index() + 1) % frames.length), current().ms)
    onCleanup(() => clearTimeout(timer))
  })

  /** Changes only the text that differs. Loading the email again would flash. */
  function updateEmail() {
    const shown = frame?.contentDocument?.body
    if (!shown) return
    const next = new DOMParser().parseFromString(render(current().words), "text/html").body
    const texts = textNodes(next)
    for (const [at, node] of textNodes(shown).entries()) {
      const text = texts[at]?.data
      if (text !== undefined && node.data !== text) node.data = text
    }
  }
  createEffect(on(index, updateEmail, { defer: true }))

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
          onClick={toggle}
          aria-label={isPlaying() ? "Pause the demo" : "Play the demo"}
          class="flex h-9 items-center gap-2 rounded-lg bg-muted pr-3.5 pl-3 text-sm outline-none transition-colors hover:bg-accent focus-visible:ring-2 focus-visible:ring-ring"
        >
          <Show when={isPlaying()} fallback={<IconPlay class="icon" />}>
            <IconPause class="icon" />
          </Show>
          {isPlaying() ? "Pause" : "Play"}
        </button>
      </div>

      <figure
        ref={figure}
        aria-label="Demo: words change in welcome.ts, and the email beside it changes with them"
        class="surface mt-8 grid overflow-hidden rounded-3xl md:mt-12 lg:grid-cols-2"
      >
        <div class="min-w-0 pt-5 pb-6 md:pt-7 lg:pb-8">
          <div class="px-6 font-mono text-[13px] text-muted-foreground md:px-8">welcome.ts</div>
          <pre class="mt-4 font-mono text-[12px] leading-[1.7] max-[374px]:text-[11px] sm:text-[13px]">
            <For each={lines}>
              {(line) => (
                <CodeLine
                  line={line}
                  words={current().words}
                  editing={hasPlayed() ? current().editing : undefined}
                />
              )}
            </For>
          </pre>
        </div>

        <div class="relative mx-3 h-[21rem] overflow-hidden rounded-t-2xl bg-card shadow-sheet md:mx-6 lg:mt-6 lg:mr-6 lg:ml-0 lg:h-[22rem]">
          <EmailFrame
            title="Welcome email"
            html={original}
            ref={(element) => {
              frame = element
            }}
            onLoad={updateEmail}
          />
        </div>
      </figure>
    </div>
  )
}

function textNodes(body: HTMLElement) {
  const walker = body.ownerDocument.createTreeWalker(body, NodeFilter.SHOW_TEXT)
  const nodes: Text[] = []
  while (walker.nextNode()) nodes.push(walker.currentNode as Text)
  return nodes
}

/** Long lines wrap under their own indent, the way an editor wraps them. A character is 0.6em. */
function CodeLine(props: { line: Token[]; words: Record<Word, string>; editing?: Word }) {
  const indent = /^\s*/.exec(props.line.map((token) => token.text).join(""))?.[0].length ?? 0
  const word = props.line.find((token) => token.word)?.word
  const isEditing = () => word !== undefined && props.editing === word

  return (
    <code
      class={cn(
        "mx-3 block rounded-md px-3 transition-colors duration-200 md:mx-4 md:px-4",
        // An edited line stays on one row, so it can't wrap differently mid-word.
        word ? "whitespace-pre" : "whitespace-pre-wrap break-words",
        isEditing() && "bg-accent"
      )}
      style={{ "--hang": `${(indent + 2) * 0.6}em` } as JSX.CSSProperties}
    >
      <span class="block pl-[var(--hang)] -indent-[var(--hang)]">
        <For each={props.line}>
          {(token) => (
            <span style={{ color: token.color }}>
              {token.word ? props.words[token.word] : token.text}
              <Show when={token.word && isEditing()}>
                <span class="-mr-0.5 inline-block h-[1.2em] w-0.5 bg-foreground align-text-bottom" />
              </Show>
            </span>
          )}
        </For>
      </span>
    </code>
  )
}
