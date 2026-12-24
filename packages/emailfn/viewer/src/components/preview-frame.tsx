import { onCleanup } from "solid-js"

interface PreviewFrameProps {
  html: string
  title: string
  /** Changing this starts the preview at the top again. */
  templateKey: string | null
  /** What `prefers-color-scheme` matches inside the email. */
  colorScheme: "light" | "dark"
}

/**
 * Renders the email in a sandboxed frame. `allow-same-origin` without `allow-scripts` keeps email
 * scripts off while letting the viewer reach into the document, so a reload can keep the scroll
 * position, links open in a new tab, and shortcuts still work after clicking into the preview.
 *
 * Browsers take a frame's preferred color scheme from the `color-scheme` of its element, so the
 * email switches on its own: its HTML is never changed, and neither the OS nor the viewer theme
 * leaks in. `Canvas` is the page color behind an email that doesn't paint its own.
 */
export function PreviewFrame(props: PreviewFrameProps) {
  let frame!: HTMLIFrameElement
  let scrollTop = 0
  let scrolledTemplate: string | null = null
  let detach: (() => void) | undefined

  function handleLoad() {
    detach?.()
    const view = frame.contentWindow
    const doc = frame.contentDocument
    if (!view || !doc) return

    if (scrolledTemplate !== props.templateKey) scrollTop = 0
    scrolledTemplate = props.templateKey
    view.scrollTo(0, scrollTop)

    const onScroll = () => {
      scrollTop = view.scrollY
    }
    const onClick = (event: MouseEvent) => {
      const link = (event.target as Element | null)?.closest?.("a[href]")
      const href = link?.getAttribute("href") ?? ""
      if (!link || href.startsWith("#")) return
      event.preventDefault()
      if (/^(?:https?|mailto|tel):/i.test(href)) window.open(href, "_blank", "noopener")
    }
    const onKeyDown = (event: KeyboardEvent) => {
      const { key, metaKey, ctrlKey, altKey, shiftKey } = event
      const forwarded = new KeyboardEvent("keydown", {
        key,
        metaKey,
        ctrlKey,
        altKey,
        shiftKey,
        cancelable: true,
      })
      if (!window.dispatchEvent(forwarded)) event.preventDefault()
    }

    view.addEventListener("scroll", onScroll, { passive: true })
    doc.addEventListener("click", onClick)
    doc.addEventListener("keydown", onKeyDown)
    detach = () => {
      view.removeEventListener("scroll", onScroll)
      doc.removeEventListener("click", onClick)
      doc.removeEventListener("keydown", onKeyDown)
    }
  }

  onCleanup(() => detach?.())

  return (
    <iframe
      ref={frame}
      class="h-full w-full flex-1 bg-[Canvas]"
      style={{ "color-scheme": props.colorScheme }}
      srcdoc={props.html}
      sandbox="allow-same-origin allow-popups allow-popups-to-escape-sandbox"
      title={props.title}
      onLoad={handleLoad}
    />
  )
}
