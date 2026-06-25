import { templates } from "@velite"
import { useClipboard } from "bagon-hooks"
import { createMemo, createSignal, Show } from "solid-js"
import { useMetadata } from "vike-metadata-solid"
import { usePageContext } from "vike-solid/usePageContext"
import {
  IconCheck,
  IconChevronDown,
  IconCopy,
  IconDeviceLaptop,
  IconDeviceMobile,
} from "@/assets/icons"
import { CopyCommand } from "@/components/copy-command"
import { TemplateSourceCode } from "@/components/template-source-code"
import { BreadcrumbComp } from "@/components/ui/breadcrumb"
import { Button } from "@/components/ui/button"
import { DropdownMenuComp } from "@/components/ui/dropdown-menu"
import getTitle from "@/utils/get-title"
import {
  extractTemplateCodeBlock,
  extractTemplatePreviewHtml,
  SUPPORTED_LANGUAGES,
  templateExcerpt,
} from "@/utils/template-markdown"
import { templateGithubBlobUrl } from "@/utils/template-github"
import { withBasePath } from "@/utils/base-path"

export default function TemplateDetailPage() {
  const pageContext = usePageContext()
  const slug = createMemo(() => String(pageContext.routeParams?.slug ?? ""))

  const template = createMemo(() => templates.find((t) => t.slugAsParams === slug()))

  const code = createMemo(() => {
    const raw = template()?.rawMarkdown
    return raw ? extractTemplateCodeBlock(raw) : null
  })

  const previewHtml = createMemo(() => {
    const raw = template()?.rawMarkdown
    return raw ? extractTemplatePreviewHtml(raw) : null
  })

  const [viewport, setViewport] = createSignal<"desktop" | "mobile">("desktop")
  const [language, setLanguage] = createSignal("typescript")
  const { copied, copy } = useClipboard()

  useMetadata(() => {
    const t = template()
    if (!t) return { title: getTitle("Template") }
    return {
      title: getTitle(t.title),
      description: templateExcerpt(t),
    }
  })

  const registryCommand = createMemo(() => {
    const s = slug()
    return `npx shadcn add ${templateGithubBlobUrl(s)}`
  })

  const sourceGithubUrl = createMemo(() => templateGithubBlobUrl(slug()))

  const activeLanguage = createMemo(
    () => SUPPORTED_LANGUAGES.find((l) => l.id === language()) ?? SUPPORTED_LANGUAGES[0]
  )

  return (
    <Show
      when={template()}
      fallback={
        <div class="mx-auto max-w-5xl px-4 py-20 md:px-6">
          <h1 class="font-display text-2xl font-semibold text-foreground">Template not found</h1>
          <p class="mt-2 text-muted-foreground">
            <a href={withBasePath("/templates")} class="text-primary hover:underline">
              Back to templates
            </a>
          </p>
        </div>
      }
    >
      {(t) => (
        <div class="min-h-[calc(100vh-3.5rem)] bg-background">
          <div class="mx-auto max-w-5xl px-4 py-10 md:px-6 md:py-14">
            <BreadcrumbComp
              path={[
                { id: "templates", label: "Templates", href: withBasePath("/templates") },
                { id: "current", label: t().title, current: true },
              ]}
            />

            <header class="mt-8 border-b border-border pb-8">
              <h1 class="font-display text-3xl font-semibold tracking-[-0.02em] text-foreground md:text-4xl">{t().title}</h1>
              <p class="mt-4 max-w-2xl text-muted-foreground leading-relaxed">{templateExcerpt(t())}</p>
            </header>

            <section class="mt-10">
              <div class="flex flex-wrap items-center justify-between gap-3">
                <h2 class="font-medium text-foreground">Preview</h2>
                <div class="flex rounded-md border border-border p-0.5">
                  <Button
                    type="button"
                    variant={viewport() === "desktop" ? "secondary" : "ghost"}
                    size="sm"
                    class="h-8 gap-1.5"
                    onClick={() => setViewport("desktop")}
                  >
                    <IconDeviceLaptop class="size-4" />
                    Desktop
                  </Button>
                  <Button
                    type="button"
                    variant={viewport() === "mobile" ? "secondary" : "ghost"}
                    size="sm"
                    class="h-8 gap-1.5"
                    onClick={() => setViewport("mobile")}
                  >
                    <IconDeviceMobile class="size-4" />
                    Mobile
                  </Button>
                </div>
              </div>

              <div class="mt-4 overflow-hidden rounded-lg border border-border bg-muted/30 p-4 md:p-6">
                <div class="mx-auto transition-[max-width] duration-200" style={{
                  "max-width": viewport() === "mobile" ? "390px" : "100%",
                }}>
                  <Show
                    when={previewHtml()}
                    fallback={
                      <p class="py-12 text-center text-muted-foreground text-sm">
                        Preview unavailable for this template.
                      </p>
                    }
                  >
                    {(html) => (
                      <iframe
                        title={`${t().title} preview`}
                        sandbox="allow-same-origin"
                        srcdoc={html()}
                        class="min-h-[520px] w-full rounded-md border border-border bg-white"
                      />
                    )}
                  </Show>
                </div>
              </div>
            </section>

            <section class="mt-12">
              <div class="flex flex-wrap items-center justify-between gap-3">
                <div class="flex flex-wrap items-center gap-3">
                  <h2 class="font-medium text-foreground">Source</h2>
                  <a
                    href={sourceGithubUrl()}
                    target="_blank"
                    rel="noopener noreferrer"
                    class="font-mono text-xs text-muted-foreground hover:text-foreground hover:underline"
                  >
                    View on GitHub
                  </a>
                </div>
                <div class="flex flex-wrap items-center gap-2">
                  <DropdownMenuComp
                    options={SUPPORTED_LANGUAGES.map((lang) => ({
                      type: "item" as const,
                      itemDisplay: (
                        <span class={lang.available ? "" : "text-muted-foreground"}>
                          {lang.label}
                          {!lang.available ? (
                            <span class="ml-2 font-mono text-[10px] uppercase tracking-wider">
                              Soon
                            </span>
                          ) : null}
                        </span>
                      ),
                      itemOnSelect: () => {
                        if (lang.available) setLanguage(lang.id)
                      },
                    }))}
                  >
                    <Button variant="outline" size="sm" class="h-9 gap-2 font-normal">
                      {activeLanguage().label}
                      <IconChevronDown class="size-4 opacity-60" />
                    </Button>
                  </DropdownMenuComp>
                  <Button
                    type="button"
                    variant="secondary"
                    size="sm"
                    class="h-9 gap-2"
                    disabled={!code()}
                    onClick={() => {
                      const c = code()
                      if (c) copy(c)
                    }}
                  >
                    <Show when={copied()} fallback={<IconCopy class="size-4" />}>
                      <IconCheck class="size-4" />
                    </Show>
                    {copied() ? "Copied" : "Copy code"}
                  </Button>
                </div>
              </div>

              <Show
                when={code()}
                fallback={
                  <p class="mt-4 text-muted-foreground text-sm">No TypeScript source found in this template.</p>
                }
              >
                {(source) => <TemplateSourceCode code={source()} />}
              </Show>
            </section>

            <section class="mt-12 rounded-lg border border-border bg-card p-6 md:p-8">
              <h2 class="font-medium text-foreground">shadcn registry</h2>
              <p class="mt-2 text-muted-foreground text-sm">
                Add this template to a project that uses the shadcn CLI.
              </p>
              <div class="mt-4">
                <CopyCommand command={registryCommand()} />
              </div>
            </section>
          </div>
        </div>
      )}
    </Show>
  )
}