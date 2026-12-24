import type { JSX } from "solid-js"
import { cn } from "@/utils/cn"

interface SidebarProps {
  class?: string
  children?: JSX.Element
}

export function Sidebar(props: SidebarProps) {
  return (
    <aside
      class={cn(
        "fixed top-14 z-30 hidden h-[calc(100vh-3.5rem)] w-full shrink-0 overflow-y-auto bg-background md:sticky md:block md:w-60 lg:w-72",
        props.class
      )}
    >
      <div class="flex min-h-full flex-col pt-5 pb-8">{props.children}</div>
    </aside>
  )
}
