import { templates } from "@velite"
import { For } from "solid-js"
import { useMetadata } from "vike-metadata-solid"
import { Badge } from "@/components/ui/badge"
import { RevealOnView } from "@/components/reveal-on-view"
import getTitle from "@/utils/get-title"
import { templateExcerpt } from "@/utils/template-markdown"
import { withBasePath } from "@/utils/base-path"

const sortedTemplates = [...templates].sort((a, b) => a.title.localeCompare(b.title))

export default function TemplatesGalleryPage() {
  useMetadata({
    title: getTitle("Email Templates"),
    description: "A curated set of common email templates ready to use.",
  })

  return (
    <div class="min-h-[calc(100vh-3.5rem)] bg-background">
      <div class="mx-auto max-w-5xl px-4 py-16 md:px-6 md:py-20">
        <RevealOnView>
          <h1 class="font-display text-3xl font-semibold tracking-[-0.02em] text-foreground md:text-4xl">Email Templates</h1>
          <p class="mt-4 max-w-2xl text-muted-foreground leading-relaxed">
            A curated set of common email templates ready to use.
          </p>
        </RevealOnView>

        <div class="mt-12 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          <For each={sortedTemplates}>
            {(template, index) => (
              <RevealOnView delayMs={index() * 60}>
                <a
                  href={withBasePath(`/templates/${template.slugAsParams}`)}
                  class="group flex h-full flex-col rounded-lg border border-border bg-card p-6 transition-[box-shadow,transform] duration-200 hover:-translate-y-px hover:shadow-[0_2px_8px_rgba(0,0,0,0.04)]"
                >
                  <div class="flex flex-wrap gap-2">
                    <For each={template.categories ?? []}>
                      {(category) => (
                        <Badge variant="secondary" class="font-normal capitalize">
                          {category}
                        </Badge>
                      )}
                    </For>
                  </div>
                  <h2 class="mt-4 font-medium text-foreground group-hover:text-primary">{template.title}</h2>
                  <p class="mt-2 flex-1 text-muted-foreground text-sm leading-relaxed">
                    {templateExcerpt(template)}
                  </p>
                  <span class="mt-4 font-mono text-muted-foreground text-xs">View template →</span>
                </a>
              </RevealOnView>
            )}
          </For>
        </div>
      </div>
    </div>
  )
}