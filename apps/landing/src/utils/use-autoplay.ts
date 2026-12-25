import { createMemo, createSignal, onCleanup, onMount } from "solid-js"

/**
 * For motion that starts by itself: it runs while `element` is on screen, until someone pauses it.
 * With reduced motion it waits for them to press Play.
 */
export function useAutoplay(element: () => Element, threshold: number) {
  const [isPlaying, setIsPlaying] = createSignal(false)
  const [isVisible, setIsVisible] = createSignal(false)
  const isRunning = createMemo(() => isPlaying() && isVisible())

  onMount(() => {
    setIsPlaying(!window.matchMedia("(prefers-reduced-motion: reduce)").matches)
    const observer = new IntersectionObserver(([entry]) => setIsVisible(entry.isIntersecting), {
      threshold,
    })
    observer.observe(element())
    onCleanup(() => observer.disconnect())
  })

  return { isPlaying, isRunning, toggle: () => setIsPlaying(!isPlaying()) }
}
