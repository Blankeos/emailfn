import { createSignal, For, type JSX, onCleanup, onMount } from "solid-js"
import { IconFilePlus, IconTerminal } from "@/assets/icons"
import { EmailFrame } from "@/components/email-frame"
import { WalkingAgents } from "@/components/walking-agents"
import { cn } from "@/utils/cn"
import { emailTemplates } from "@/utils/email-templates"
import { GUIDE } from "../../../../packages/emailfn/src/core/help"

const STEP_MS = 450

const invite = emailTemplates.find((template) => template.slug === "team-invite")
if (!invite) throw new Error("The agent session needs the team invite template")
const inviteHtml = invite.html

/** The steps `emailfn` really prints: a command, then the first sentence of what it does. */
const guide = GUIDE.split("Start here:\n")[1]
  .split("\n\n")[0]
  .split("\n")
  .map((line) => {
    const [command, what] = line.trim().split(/\s{2,}/)
    return [command, what.replace(/(?<=\.) .*/, "")]
  })

/**
 * An agent learning emailfn from the CLI and handing back an email. The steps come in one by one,
 * once, when they scroll into view. Without JavaScript, or with reduced motion, they are just there.
 */
export function AgentSession() {
  let figure!: HTMLElement
  const [shown, setShown] = createSignal(Number.POSITIVE_INFINITY)

  onMount(() => {
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return
    let timer: ReturnType<typeof setInterval> | undefined
    setShown(0)
    const observer = new IntersectionObserver(
      ([entry]) => {
        if (!entry.isIntersecting) return
        observer.disconnect()
        setShown(1)
        timer = setInterval(() => {
          if (setShown((count) => count + 1) > 5) clearInterval(timer)
        }, STEP_MS)
      },
      { threshold: 0.25 }
    )
    observer.observe(figure)
    onCleanup(() => {
      observer.disconnect()
      clearInterval(timer)
    })
  })

  const step = (index: number) =>
    cn(
      "transition-[opacity,translate] duration-300 ease-out",
      shown() <= index && "translate-y-1.5 opacity-0"
    )

  return (
    <div class="@container relative min-w-0">
      <WalkingAgents />
      <figure
        ref={figure}
        aria-label="Example: a coding agent makes a team invite with emailfn"
        class="surface overflow-hidden rounded-3xl px-5 pt-6 md:px-8 md:pt-8"
      >
        <p
          class={cn(
            "ml-auto w-fit max-w-[85%] rounded-2xl bg-accent px-4 py-2.5 text-[15px] leading-6",
            step(0)
          )}
        >
          Make us a team invite with emailfn.
        </p>

        <ol class="mt-7 space-y-5">
          <Step icon={IconTerminal} title="bunx emailfn" class={step(1)}>
            <For each={guide}>
              {([command, what]) => (
                <span class="block truncate">
                  <span class="inline-block w-[15em]">{command}</span>
                  <span class="max-sm:hidden">{what}</span>
                </span>
              )}
            </For>
          </Step>
          <Step icon={IconFilePlus} title="src/emails/team-invite.ts" class={step(2)} />
          <Step icon={IconTerminal} title="bunx emailfn check" class={step(3)}>
            <span class="block">
              <span class="text-success">✓</span> team-invite
            </span>
          </Step>
        </ol>

        <p class={cn("mt-7 text-[15px] leading-6", step(4))}>Your team invite is ready.</p>
        <div
          class={cn(
            "relative mt-4 h-[17rem] overflow-hidden rounded-t-2xl bg-card shadow-sheet lg:h-[21rem]",
            step(5)
          )}
        >
          <EmailFrame title="Team invite email" html={inviteHtml} />
        </div>
      </figure>
    </div>
  )
}

function Step(props: {
  icon: (props: { class?: string }) => JSX.Element
  title: string
  class?: string
  children?: JSX.Element
}) {
  return (
    <li class={cn("flex gap-3 font-mono text-[13px] leading-[1.7]", props.class)}>
      <props.icon class="icon mt-[3px] text-muted-foreground" />
      <div class="min-w-0 flex-1">
        {props.title}
        <div class="mt-1 text-muted-foreground empty:hidden">{props.children}</div>
      </div>
    </li>
  )
}
