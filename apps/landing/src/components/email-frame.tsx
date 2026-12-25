import { useThemeContext } from "@/contexts/theme.context"
import { withEmailTheme } from "@/utils/email-templates"

/** A real email filling its container, at 80% on small screens. It's a picture: nothing in it can be used. */
export function EmailFrame(props: {
  title: string
  html: string
  ref?: (element: HTMLIFrameElement) => void
  onLoad?: () => void
}) {
  const { inferredTheme } = useThemeContext()
  return (
    <iframe
      ref={props.ref}
      title={props.title}
      sandbox="allow-same-origin"
      srcdoc={withEmailTheme(props.html, inferredTheme())}
      loading="lazy"
      tabIndex={-1}
      aria-hidden="true"
      onLoad={() => props.onLoad?.()}
      class="pointer-events-none absolute top-0 left-0 h-[125%] w-[125%] origin-top-left scale-[0.8] lg:size-full lg:scale-100"
    />
  )
}
