import { useClipboard } from "bagon-hooks"
import { Show } from "solid-js"
import { IconCheck, IconCopy } from "@/assets/icons"
import { cn } from "@/utils/cn"

/** The whole thing is the copy button. */
export function CopyCommand(props: { command: string; class?: string }) {
  const { copied, copy } = useClipboard()

  return (
    <button
      type="button"
      onClick={() => copy(props.command)}
      aria-label={copied() ? "Copied" : `Copy ${props.command}`}
      class={cn(
        "group flex h-11 items-center gap-4 rounded-xl bg-muted pr-3.5 pl-4 font-mono text-[13px] outline-none transition-colors hover:bg-accent focus-visible:ring-2 focus-visible:ring-ring",
        props.class
      )}
    >
      <span class="flex-1 truncate text-left">{props.command}</span>
      <Show
        when={copied()}
        fallback={
          <IconCopy class="icon text-muted-foreground transition-colors group-hover:text-foreground" />
        }
      >
        <IconCheck class="icon text-success" />
      </Show>
    </button>
  )
}

/** What people paste to their coding agent. The README has the same line. */
const AGENT_PROMPT = { start: "Write my emails with emailfn. Run ", command: "bunx emailfn" }

export function CopyPrompt(props: { class?: string }) {
  const { copied, copy } = useClipboard()

  return (
    <button
      type="button"
      onClick={() => copy(`${AGENT_PROMPT.start}\`${AGENT_PROMPT.command}\` to learn how.`)}
      aria-label={copied() ? "Copied" : "Copy the prompt for your agent"}
      class={cn(
        "group flex w-full items-start gap-4 rounded-xl bg-muted py-3.5 pr-3.5 pl-4 text-left text-[15px] leading-6 outline-none transition-colors hover:bg-accent focus-visible:ring-2 focus-visible:ring-ring",
        props.class
      )}
    >
      <span class="flex-1">
        {AGENT_PROMPT.start}
        <code class="whitespace-nowrap font-mono text-[13px]">{AGENT_PROMPT.command}</code> to learn
        how.
      </span>
      <Show
        when={copied()}
        fallback={
          <IconCopy class="icon mt-1 text-muted-foreground transition-colors group-hover:text-foreground" />
        }
      >
        <IconCheck class="icon mt-1 text-success" />
      </Show>
    </button>
  )
}
