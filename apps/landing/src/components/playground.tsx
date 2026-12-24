import type { Viewer } from "@emailfn/viewer/components/viewer"
import {
  type Component,
  type ComponentProps,
  createSignal,
  For,
  onCleanup,
  onMount,
} from "solid-js"
import { withBasePath } from "@/utils/base-path"
import { cn } from "@/utils/cn"

const SHOTS = [
  { name: "desktop-light", class: "hidden md:block md:dark:hidden" },
  { name: "desktop-dark", class: "hidden md:dark:block" },
  { name: "phone-light", class: "md:hidden dark:hidden" },
  { name: "phone-dark", class: "hidden dark:block md:dark:hidden" },
]

/**
 * emailfn's own viewer, running on the site's templates. Until it has loaded, a picture of it holds
 * its place. Nothing inside scrolls until someone clicks or tabs into it, so scrolling the page
 * never gets caught.
 */
export function Playground(props: {
  template: string
  onRender: ComponentProps<typeof Viewer>["onRender"]
}) {
  let root!: HTMLElement
  const [loaded, setLoaded] = createSignal<Component>()
  const [isReady, setIsReady] = createSignal(false)
  const [isInUse, setIsInUse] = createSignal(false)

  onMount(() => {
    const observer = new IntersectionObserver(
      ([entry]) => {
        if (!entry.isIntersecting) return
        observer.disconnect()
        void load()
      },
      { rootMargin: "400px" }
    )
    observer.observe(root)

    const onPointerDown = (event: PointerEvent) => {
      if (!root.contains(event.target as Node)) setIsInUse(false)
    }
    document.addEventListener("pointerdown", onPointerDown)
    onCleanup(() => {
      observer.disconnect()
      document.removeEventListener("pointerdown", onPointerDown)
    })
  })

  async function load() {
    const [{ Viewer }, { playgroundApi }] = await Promise.all([
      import("@emailfn/viewer/components/viewer"),
      import("@/utils/playground-api"),
    ])
    setLoaded(() => () => (
      <Viewer
        embedded
        api={playgroundApi}
        initialTemplate={props.template}
        onRender={(template, params) => {
          setIsReady(true)
          props.onRender?.(template, params)
        }}
      />
    ))
  }

  return (
    <section
      ref={root}
      aria-label="Playground"
      onPointerDown={() => setIsInUse(true)}
      onFocusIn={() => setIsInUse(true)}
      onPointerLeave={(event) => event.pointerType === "mouse" && setIsInUse(false)}
      class={cn(
        "surface relative h-[46rem] overflow-hidden rounded-3xl md:h-[42rem]",
        !isInUse() &&
          "[&_.overflow-auto]:overflow-hidden [&_.overflow-y-auto]:overflow-hidden [&_iframe]:pointer-events-none"
      )}
    >
      <For each={SHOTS}>
        {(shot) => (
          <img
            src={withBasePath(`/playground/${shot.name}.webp`)}
            alt="The emailfn viewer: templates on the left, a receipt in the middle, and its variables on the right"
            loading="lazy"
            decoding="async"
            class={cn(
              "absolute inset-0 size-full object-cover object-left-top transition-opacity duration-300",
              shot.class,
              isReady() && "opacity-0"
            )}
          />
        )}
      </For>
      <div
        class={cn("absolute inset-0 transition-opacity duration-300", !isReady() && "opacity-0")}
      >
        {loaded()?.({})}
      </div>
    </section>
  )
}
