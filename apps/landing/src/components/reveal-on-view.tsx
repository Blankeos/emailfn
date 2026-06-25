import { createSignal, onCleanup, onMount, type JSX } from "solid-js"
import { cn } from "@/utils/cn"

export function RevealOnView(props: {
  children: JSX.Element
  class?: string
  delayMs?: number
}) {
  const [visible, setVisible] = createSignal(false)
  let ref: HTMLDivElement | undefined

  onMount(() => {
    if (typeof IntersectionObserver === "undefined") {
      setVisible(true)
      return
    }

    const observer = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) {
          if (entry.isIntersecting) {
            setVisible(true)
            observer.disconnect()
          }
        }
      },
      { threshold: 0.12, rootMargin: "0px 0px -8% 0px" }
    )

    if (ref) observer.observe(ref)
    onCleanup(() => observer.disconnect())
  })

  return (
    <div
      ref={ref}
      class={cn(
        "transition-[opacity,transform] duration-[600ms] ease-[cubic-bezier(0.16,1,0.3,1)] motion-reduce:transition-none",
        visible() ? "translate-y-0 opacity-100" : "translate-y-3 opacity-0",
        props.class
      )}
      style={{
        "transition-delay": props.delayMs ? `${props.delayMs}ms` : undefined,
      }}
    >
      {props.children}
    </div>
  )
}