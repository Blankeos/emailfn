import { useClipboard } from "bagon-hooks"
import { type Component, createEffect, createMemo, createSignal, For, Show } from "solid-js"
import { Dynamic } from "solid-js/web"
import { useMetadata } from "vike-metadata-solid"
import { usePageContext } from "vike-solid/usePageContext"
import { IconCheck, IconCopy, IconGithub, IconMoon, IconPhone } from "@/assets/icons"
import { SiteFooter } from "@/components/site-footer"
import { TemplateSourceCode } from "@/components/template-source-code"
import { Button, buttonVariants } from "@/components/ui/button"
import { useThemeContext } from "@/contexts/theme.context"
import { withBasePath } from "@/utils/base-path"
import { cn } from "@/utils/cn"
import { emailTemplates, withEmailTheme } from "@/utils/email-templates"
import getTitle from "@/utils/get-title"
import { templateGithubBlobUrl } from "@/utils/template-github"

export default function TemplateDetailPage() {
  const pageContext = usePageContext()
  const slug = createMemo(() => String(pageContext.routeParams?.slug ?? ""))

  const template = createMemo(() => emailTemplates.find((t) => t.slug === slug()))

  const { inferredTheme } = useThemeContext()
  const [isPhone, setIsPhone] = createSignal(false)
  /** Follows the site's theme until someone picks one here. */
  const [pickedTheme, setPickedTheme] = createSignal<"light" | "dark">()
  const emailTheme = () => pickedTheme() ?? inferredTheme()
  const [fileName, setFileName] = createSignal("_layout.ts")
  createEffect(() => setFileName(`${slug()}.ts`))
  const file = () => template()?.files.find((f) => f.name === fileName()) ?? template()?.files[0]
  const { copied, copy } = useClipboard()

  useMetadata(() => {
    const t = template()
    if (!t) return { title: getTitle("Template") }
    return {
      title: getTitle(t.title),
      description: t.description,
    }
  })

  const sourceGithubUrl = createMemo(() => templateGithubBlobUrl(file()?.name ?? ""))

  return (
    <Show
      when={template()}
      fallback={
        <div class="mx-auto max-w-[78rem] px-4 py-20 md:px-6">
          <h1 class="title">Template not found</h1>
          <p class="mt-2 text-muted-foreground">
            <a href={withBasePath("/templates")} class="underline underline-offset-4">
              Back to templates
            </a>
          </p>
        </div>
      }
    >
      {(t) => (
        <>
          <main class="mx-auto max-w-[78rem] px-4 pt-10 pb-16 md:px-6 md:pt-14">
            <a
              href={withBasePath("/templates")}
              class="rounded text-muted-foreground text-sm outline-none transition-colors hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring"
            >
              Templates
            </a>
            <h1 class="title mt-2">{t().title}</h1>
            <p class="mt-3 max-w-[52ch] text-muted-foreground leading-relaxed">{t().description}</p>

            <section aria-label="Preview" class="surface mt-10 overflow-hidden rounded-3xl">
              <div class="flex items-center gap-0.5 py-3 pr-3 pl-5 md:pl-6">
                <p class="min-w-0 flex-1 truncate font-medium text-[15px] tracking-[-0.01em]">
                  <span class="sr-only">Subject: </span>
                  {t().subject}
                </p>
                <Toggle
                  label="Phone width"
                  icon={IconPhone}
                  pressed={isPhone()}
                  class="max-md:hidden"
                  onChange={setIsPhone}
                />
                <Toggle
                  label="Dark email"
                  icon={IconMoon}
                  pressed={emailTheme() === "dark"}
                  onChange={(dark) => setPickedTheme(dark ? "dark" : "light")}
                />
              </div>
              <div class="px-2 md:px-4">
                <div
                  class={cn(
                    "mx-auto h-[40rem] overflow-hidden bg-card shadow-sheet",
                    isPhone() ? "max-w-[390px] rounded-t-[28px]" : "rounded-t-2xl"
                  )}
                >
                  <iframe
                    title={`${t().title} preview`}
                    sandbox="allow-same-origin"
                    srcdoc={withEmailTheme(t().html, emailTheme())}
                    class="block h-full w-full"
                  />
                </div>
              </div>
            </section>

            <section class="mt-16">
              <h2 class="font-semibold text-xl tracking-[-0.02em]">Source</h2>
              <p class="mt-2 max-w-[60ch] text-muted-foreground leading-relaxed">
                Put both files in your emails folder. Your brand goes at the top of{" "}
                <code class="font-mono text-[0.9em] text-foreground">_layout.ts</code>, once for
                every email.
              </p>
              <div class="surface mt-6 overflow-hidden rounded-3xl">
                <div class="flex flex-wrap items-center gap-0.5 px-3 pt-3 md:px-5 md:pt-4">
                  <For each={t().files}>
                    {(f) => (
                      <Button
                        variant="ghost"
                        size="sm"
                        class="font-mono font-normal aria-pressed:bg-accent aria-pressed:text-foreground"
                        aria-pressed={f.name === file()?.name}
                        onClick={() => setFileName(f.name)}
                      >
                        {f.name}
                      </Button>
                    )}
                  </For>
                  <a
                    href={sourceGithubUrl()}
                    target="_blank"
                    rel="noopener noreferrer"
                    aria-label="View on GitHub"
                    title="View on GitHub"
                    class={cn(buttonVariants({ variant: "ghost", size: "icon" }), "ml-auto size-9")}
                  >
                    <IconGithub class="icon" />
                  </a>
                  <Button
                    variant="ghost"
                    size="icon"
                    class="size-9"
                    aria-label={copied() ? "Copied" : "Copy code"}
                    title="Copy code"
                    onClick={() => copy(file()?.code ?? "")}
                  >
                    <Show when={copied()} fallback={<IconCopy class="icon" />}>
                      <IconCheck class="icon text-success" />
                    </Show>
                  </Button>
                </div>
                <Show when={file()}>{(f) => <TemplateSourceCode code={f().code} />}</Show>
              </div>
            </section>
          </main>
          <SiteFooter />
        </>
      )}
    </Show>
  )
}

function Toggle(props: {
  label: string
  icon: Component<{ class?: string }>
  pressed: boolean
  class?: string
  onChange: (pressed: boolean) => void
}) {
  return (
    <Button
      variant="ghost"
      size="icon"
      class={cn("size-9 aria-pressed:bg-accent aria-pressed:text-foreground", props.class)}
      aria-label={props.label}
      title={props.label}
      aria-pressed={props.pressed}
      onClick={() => props.onChange(!props.pressed)}
    >
      <Dynamic component={props.icon} class="icon" />
    </Button>
  )
}
