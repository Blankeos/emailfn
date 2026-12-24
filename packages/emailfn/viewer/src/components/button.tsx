import { type ComponentProps, Show, splitProps } from "solid-js"
import { IconLoading } from "../assets/icons"
import { cn } from "../utils/cn"

const BASE =
  "inline-flex shrink-0 items-center justify-center gap-1.5 whitespace-nowrap rounded-lg text-[13px] outline-none transition-colors focus-visible:ring-2 focus-visible:ring-ring disabled:pointer-events-none disabled:opacity-45"

const VARIANTS = {
  primary: "bg-primary font-medium text-primary-foreground hover:bg-primary/85",
  soft: "bg-muted font-medium text-foreground hover:bg-accent",
  ghost:
    "text-muted-foreground hover:bg-muted hover:text-foreground aria-pressed:bg-accent aria-pressed:text-foreground",
}

/** Taller below `md`, where fingers use them. */
const SIZES = {
  text: "h-10 px-3.5 md:h-8 md:px-3",
  icon: "size-10 md:size-8",
}

type Look = { variant?: keyof typeof VARIANTS; size?: keyof typeof SIZES; class?: string }

export function buttonClass(look: Look = {}) {
  return cn(BASE, VARIANTS[look.variant ?? "primary"], SIZES[look.size ?? "text"], look.class)
}

export function Button(props: ComponentProps<"button"> & Look & { loading?: boolean }) {
  const [local, rest] = splitProps(props, ["variant", "size", "class", "loading", "children"])
  return (
    <button type="button" {...rest} class={buttonClass(local)}>
      <Show when={local.loading}>
        <IconLoading class="icon" />
      </Show>
      {local.children}
    </button>
  )
}

/** An icon on its own. `label` is its name for screen readers and its tooltip. */
export function IconButton(props: ComponentProps<"button"> & Look & { label: string }) {
  const [local, rest] = splitProps(props, ["label"])
  return (
    <Button variant="ghost" size="icon" aria-label={local.label} title={local.label} {...rest} />
  )
}
