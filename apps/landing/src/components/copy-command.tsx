import { useClipboard } from "bagon-hooks"
import { Show } from "solid-js"
import { IconCheck, IconCopy } from "@/assets/icons"
import { Button } from "@/components/ui/button"
import { cn } from "@/utils/cn"

export function CopyCommand(props: { command: string; class?: string; label?: string }) {
  const { copied, copy } = useClipboard()

  return (
    <div
      class={cn(
        "flex items-center gap-2 rounded-md border border-border bg-muted/40 px-3 py-2 font-mono text-sm",
        props.class
      )}
    >
      <code class="min-w-0 flex-1 truncate text-foreground/90">{props.command}</code>
      <Button
        type="button"
        variant="ghost"
        size="sm"
        class="h-8 shrink-0 gap-1.5 px-2 text-xs"
        onClick={() => copy(props.command)}
      >
        <Show when={copied()} fallback={<IconCopy class="size-3.5" />}>
          <IconCheck class="size-3.5" />
        </Show>
        {copied() ? "Copied" : (props.label ?? "Copy")}
      </Button>
    </div>
  )
}