import { createEffect, onMount } from "solid-js"
import { IconClaudeCode, IconCodex, IconPause, IconPlay } from "@/assets/icons"
import { useAutoplay } from "@/utils/use-autoplay"

const REST_MS = 1300
const HOP_MS = 360
/** How far one hop goes, in percent of the card's width. */
const HOP = 7

type Agent = "claude" | "codex"

/** Where they start, in percent of the card's width. The still page shows them here too. */
const start: Record<Agent, number> = { claude: 6, codex: 66 }

/** They take turns, keep to their own side, and end where they started, so the loop has no seam. */
const walk: [Agent, number][] = [
  ["claude", 27],
  ["codex", 52],
  ["claude", 13],
  ["codex", 76],
  ["claude", 41],
  ["codex", 59],
  ["claude", start.claude],
  ["codex", start.codex],
]

/** Each agent's walk as keyframes over the whole loop: across at a steady pace, and up and down. */
function keyframes(agent: Agent) {
  const across: { at: number; x: number }[] = [{ at: 0, x: start[agent] }]
  const up: { at: number; y: number; easing?: string }[] = [{ at: 0, y: 0 }]
  const position = { ...start }
  let at = 0

  for (const [who, to] of walk) {
    at += REST_MS
    const from = position[who]
    const hops = Math.max(1, Math.round(Math.abs(to - from) / HOP))
    if (who === agent) {
      across.push({ at, x: from }, { at: at + hops * HOP_MS, x: to })
      for (let hop = 0; hop < hops; hop++) {
        const lift = at + hop * HOP_MS
        up.push(
          { at: lift, y: 0, easing: "ease-out" },
          { at: lift + HOP_MS / 2, y: -10, easing: "ease-in" }
        )
      }
      up.push({ at: at + hops * HOP_MS, y: 0 })
    }
    position[who] = to
    at += hops * HOP_MS
  }

  const duration = at
  return {
    duration,
    across: [...across, { at, x: start[agent] }].map(({ at, x }) => ({
      offset: at / duration,
      translate: `${x}cqw`,
    })),
    up: [...up, { at, y: 0 }].map(({ at, y, easing }) => ({
      offset: at / duration,
      transform: `translateY(${y}px)`,
      easing: easing ?? "linear",
    })),
  }
}

/**
 * Two agents hopping along the top edge of whatever this sits in. The parent has to be `relative`
 * and an inline-size container, with free space above it.
 *
 * The marks are LobeHub's icons, unchanged (MIT, @lobehub/icons-static-svg 1.107.0). They belong to
 * Anthropic and OpenAI.
 */
export function WalkingAgents() {
  let claude!: HTMLSpanElement
  let codex!: HTMLSpanElement
  const { isPlaying, isRunning, toggle } = useAutoplay(() => claude.parentElement as Element, 0)

  onMount(() => {
    let animations: Animation[] | undefined
    createEffect(() => {
      if (!isRunning() && !animations) return
      animations ??= [
        { element: claude, ...keyframes("claude") },
        { element: codex, ...keyframes("codex") },
      ].flatMap(({ element, duration, across, up }) =>
        [across, up].map((frames) =>
          element.animate(frames, { duration, iterations: Number.POSITIVE_INFINITY })
        )
      )
      for (const animation of animations) isRunning() ? animation.play() : animation.pause()
    })
  })

  return (
    <div class="absolute inset-x-0 bottom-full h-8">
      <span
        ref={claude}
        aria-hidden="true"
        class="pointer-events-none absolute bottom-0 left-0"
        style={{ translate: `${start.claude}cqw` }}
      >
        {/* The critter stands 4/24 above the bottom of its icon. */}
        <IconClaudeCode class="-mb-[7px] size-[42px]" />
      </span>
      <span
        ref={codex}
        aria-hidden="true"
        class="pointer-events-none absolute bottom-0 left-0"
        style={{ translate: `${start.codex}cqw` }}
      >
        <IconCodex class="size-7" />
      </span>
      <button
        type="button"
        onClick={toggle}
        aria-label={isPlaying() ? "Pause the walking agents" : "Play the walking agents"}
        class="absolute right-0 bottom-1.5 grid size-8 place-items-center rounded-lg text-muted-foreground outline-none transition-colors hover:bg-muted hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring"
      >
        {isPlaying() ? <IconPause class="icon" /> : <IconPlay class="icon" />}
      </button>
    </div>
  )
}
