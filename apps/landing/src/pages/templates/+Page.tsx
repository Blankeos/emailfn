import { For } from "solid-js"
import { useMetadata } from "vike-metadata-solid"
import { RevealOnView } from "@/components/reveal-on-view"
import { useThemeContext } from "@/contexts/theme.context"
import { withBasePath } from "@/utils/base-path"
import { emailTemplates, withEmailTheme } from "@/utils/email-templates"
import getTitle from "@/utils/get-title"

const description =
  "A full set for one made-up company. Copy what you need, then swap in your own brand."

export default function TemplatesGalleryPage() {
  const { inferredTheme } = useThemeContext()

  useMetadata({ title: getTitle("Email Templates"), description })

  return (
    <div class="min-h-[calc(100vh-3.5rem)] bg-background">
      <div class="mx-auto max-w-5xl px-4 py-16 md:px-6 md:py-20">
        <RevealOnView>
          <h1 class="font-display font-semibold text-3xl text-foreground tracking-[-0.02em] md:text-4xl">
            Email Templates
          </h1>
          <p class="mt-4 max-w-2xl text-muted-foreground leading-relaxed">{description}</p>
        </RevealOnView>

        <div class="mt-12 grid gap-x-5 gap-y-10 sm:grid-cols-2 lg:grid-cols-3">
          <For each={emailTemplates}>
            {(template, index) => (
              <RevealOnView delayMs={(index() % 3) * 60}>
                <a href={withBasePath(`/templates/${template.slug}`)} class="group block">
                  <div class="relative aspect-square overflow-hidden rounded-xl shadow-[0_0_0_1px_rgba(0,0,0,0.06),0_1px_3px_rgba(0,0,0,0.06)] transition-shadow duration-200 group-hover:shadow-[0_0_0_1px_rgba(0,0,0,0.08),0_8px_24px_rgba(0,0,0,0.1)] dark:shadow-[0_0_0_1px_rgba(255,255,255,0.1)] dark:group-hover:shadow-[0_0_0_1px_rgba(255,255,255,0.22)]">
                    {/* Laid out at 1.75 times the card, then scaled back to fit. */}
                    <iframe
                      title={`${template.title} preview`}
                      sandbox="allow-same-origin"
                      srcdoc={withEmailTheme(template.html, inferredTheme())}
                      tabIndex={-1}
                      aria-hidden="true"
                      class="pointer-events-none absolute top-0 left-0 h-[175%] w-[175%] origin-top-left scale-[0.5715]"
                    />
                  </div>
                  <h2 class="mt-4 font-medium text-foreground">{template.title}</h2>
                  <p class="mt-1 text-muted-foreground text-sm leading-relaxed">
                    {template.description}
                  </p>
                </a>
              </RevealOnView>
            )}
          </For>
        </div>
      </div>
    </div>
  )
}
