import { For } from "solid-js"
import { useMetadata } from "vike-metadata-solid"
import { EmailThumbnail } from "@/components/email-thumbnail"
import { SiteFooter } from "@/components/site-footer"
import { withBasePath } from "@/utils/base-path"
import { emailTemplates } from "@/utils/email-templates"
import getTitle from "@/utils/get-title"

const description =
  "A full set for one made-up company. Copy what you need, then swap in your own brand."

export default function TemplatesGalleryPage() {
  useMetadata({ title: getTitle("Email Templates"), description })

  return (
    <>
      <main class="mx-auto max-w-[78rem] px-4 pt-12 pb-16 md:px-6 md:pt-20">
        <h1 class="title">Email templates</h1>
        <p class="mt-4 max-w-[52ch] text-muted-foreground leading-relaxed">{description}</p>

        <div class="mt-10 grid gap-x-6 gap-y-10 sm:grid-cols-2 md:mt-14 lg:grid-cols-3">
          <For each={emailTemplates}>
            {(template) => (
              <a
                href={withBasePath(`/templates/${template.slug}`)}
                class="group block rounded-2xl outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-4 focus-visible:ring-offset-background"
              >
                <EmailThumbnail
                  template={template}
                  class="aspect-square transition-transform duration-200 ease-out group-hover:-translate-y-1"
                />
                <h2 class="mt-5 font-medium">{template.title}</h2>
                <p class="mt-1 text-muted-foreground text-sm leading-relaxed">
                  {template.description}
                </p>
              </a>
            )}
          </For>
        </div>
      </main>
      <SiteFooter />
    </>
  )
}
