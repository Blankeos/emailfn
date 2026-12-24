import { useThemeContext } from "@/contexts/theme.context"
import { cn } from "@/utils/cn"
import { type EmailTemplate, withEmailTheme } from "@/utils/email-templates"

/** The real email, laid out at 1.75 times the card and scaled back to fit. */
export function EmailThumbnail(props: { template: EmailTemplate; class?: string }) {
  const { inferredTheme } = useThemeContext()
  return (
    <div class={cn("relative overflow-hidden rounded-2xl bg-card shadow-sheet", props.class)}>
      <iframe
        title={`${props.template.title} preview`}
        sandbox="allow-same-origin"
        srcdoc={withEmailTheme(props.template.html, inferredTheme())}
        loading="lazy"
        tabIndex={-1}
        aria-hidden="true"
        class="pointer-events-none absolute top-0 left-0 h-[175%] w-[175%] origin-top-left scale-[0.5715]"
      />
    </div>
  )
}
