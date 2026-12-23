import { createSignal, onCleanup } from "solid-js"

/** Reactive `matchMedia`. */
export function createMediaQuery(query: string) {
  const list = window.matchMedia(query)
  const [matches, setMatches] = createSignal(list.matches)
  const update = () => setMatches(list.matches)
  list.addEventListener("change", update)
  onCleanup(() => list.removeEventListener("change", update))
  return matches
}
