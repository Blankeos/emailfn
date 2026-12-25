import { Show } from "solid-js"
import { useMetadata } from "vike-metadata-solid"
import { usePageContext } from "vike-solid/usePageContext"
import { SiteFooter } from "@/components/site-footer"
import { withBasePath } from "@/utils/base-path"
import getTitle from "@/utils/get-title"

/** Also prerendered to `404.html`, which the host serves for unknown addresses. */
export default function ErrorPage() {
  const pageContext = usePageContext()
  const failed = () => pageContext.is404 === false
  useMetadata({ title: getTitle("Page not found") })

  return (
    <>
      <main class="mx-auto min-h-[60vh] max-w-[78rem] px-4 pt-12 pb-16 md:px-6 md:pt-20">
        <h1 class="title">{failed() ? "Something broke" : "Page not found"}</h1>
        <p class="mt-4 max-w-[52ch] text-muted-foreground leading-relaxed">
          <Show when={failed()} fallback="Nothing lives at this address.">
            Reload the page to try again.
          </Show>
        </p>
        <p class="mt-8 flex gap-6">
          <a class="underline underline-offset-4" href={withBasePath("/")}>
            Home
          </a>
          <a class="underline underline-offset-4" href={withBasePath("/overview/introduction")}>
            Docs
          </a>
          <a class="underline underline-offset-4" href={withBasePath("/templates")}>
            Templates
          </a>
        </p>
      </main>
      <SiteFooter />
    </>
  )
}
