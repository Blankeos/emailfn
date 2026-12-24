import { useClipboard } from "bagon-hooks"
import { type Component, createEffect, createMemo, createSignal, For, Show } from "solid-js"
import { Dynamic } from "solid-js/web"
import { useMetadata } from "vike-metadata-solid"
import { usePageContext } from "vike-solid/usePageContext"
import {
  IconCheck,
  IconChevronDown,
  IconCopy,
  IconDeviceLaptop,
  IconDeviceMobile,
  IconMoon,
  IconSun,
} from "@/assets/icons"
import { TemplateSourceCode } from "@/components/template-source-code"
import { BreadcrumbComp } from "@/components/ui/breadcrumb"
import { Button } from "@/components/ui/button"
import { DropdownMenuComp } from "@/components/ui/dropdown-menu"
import { useThemeContext } from "@/contexts/theme.context"
import { withBasePath } from "@/utils/base-path"
import { emailTemplates, SUPPORTED_LANGUAGES, withEmailTheme } from "@/utils/email-templates"
import getTitle from "@/utils/get-title"
import { templateGithubBlobUrl } from "@/utils/template-github"

export default function TemplateDetailPage() {
  const pageContext = usePageContext()
  const slug = createMemo(() => String(pageContext.routeParams?.slug ?? ""))

  const template = createMemo(() => emailTemplates.find((t) => t.slug === slug()))

  const { inferredTheme } = useThemeContext()
  const [viewport, setViewport] = createSignal<"desktop" | "mobile">("desktop")
  /** Follows the site's theme until someone picks one here. */
  const [pickedTheme, setPickedTheme] = createSignal<"light" | "dark">()
  const emailTheme = () => pickedTheme() ?? inferredTheme()
  const [fileName, setFileName] = createSignal("_layout.ts")
  createEffect(() => setFileName(`${slug()}.ts`))
  const file = () => template()?.files.find((f) => f.name === fileName()) ?? template()?.files[0]
  const [language, setLanguage] = createSignal("typescript")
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

  const activeLanguage = createMemo(
    () => SUPPORTED_LANGUAGES.find((l) => l.id === language()) ?? SUPPORTED_LANGUAGES[0]
  )

  return (
    <Show
      when={template()}
      fallback={
        <div class="mx-auto max-w-5xl px-4 py-20 md:px-6">
          <h1 class="font-display font-semibold text-2xl text-foreground">Template not found</h1>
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

            <header class="mt-8 border-border border-b pb-8">
              <h1 class="font-display font-semibold text-3xl text-foreground tracking-[-0.02em] md:text-4xl">
                {t().title}
              </h1>
              <p class="mt-4 max-w-2xl text-muted-foreground leading-relaxed">{t().description}</p>
            </header>

            <section class="mt-10">
              <div class="flex flex-wrap items-center justify-between gap-3">
                <h2 class="font-medium text-foreground">Preview</h2>
                <div class="flex flex-wrap gap-2">
                  <Choice
                    label="Email theme"
                    value={emailTheme()}
                    onChange={setPickedTheme}
                    options={[
                      { value: "light", label: "Light", icon: IconSun },
                      { value: "dark", label: "Dark", icon: IconMoon },
                    ]}
                  />
                  <Choice
                    label="Screen"
                    value={viewport()}
                    onChange={setViewport}
                    options={[
                      { value: "desktop", label: "Desktop", icon: IconDeviceLaptop },
                      { value: "mobile", label: "Mobile", icon: IconDeviceMobile },
                    ]}
                  />
                </div>
              </div>

              <p class="mt-3 text-muted-foreground text-sm">
                Subject: <span class="text-foreground">{t().subject}</span>
              </p>
              <div
                class="mx-auto mt-4 overflow-hidden rounded-xl border border-border transition-[max-width] duration-200"
                style={{ "max-width": viewport() === "mobile" ? "390px" : "100%" }}
              >
                <iframe
                  title={`${t().title} preview`}
                  sandbox="allow-same-origin"
                  srcdoc={withEmailTheme(t().html, emailTheme())}
                  class="block h-[680px] w-full"
                />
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
                    class="font-mono text-muted-foreground text-xs hover:text-foreground hover:underline"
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
                    disabled={!file()}
                    onClick={() => {
                      const c = file()?.code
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

              <p class="mt-3 text-muted-foreground text-sm">
                Put both files in your emails folder. Your brand goes at the top of{" "}
                <code class="font-mono text-foreground text-xs">_layout.ts</code>, once for every
                email.
              </p>
              <div class="mt-4 flex">
                <Choice
                  label="File"
                  value={file()?.name ?? ""}
                  onChange={setFileName}
                  options={t().files.map((f) => ({ value: f.name, label: f.name }))}
                />
              </div>
              <Show when={file()}>{(f) => <TemplateSourceCode code={f().code} />}</Show>
            </section>
          </div>
        </div>
      )}
    </Show>
  )
}

function Choice<T extends string>(props: {
  label: string
  value: T
  options: { value: T; label: string; icon?: Component<{ class?: string }> }[]
  onChange: (value: T) => void
}) {
  return (
    <fieldset class="flex gap-0.5 rounded-lg bg-foreground/5 p-0.5" aria-label={props.label}>
      <For each={props.options}>
        {(option) => (
          <button
            type="button"
            aria-pressed={option.value === props.value}
            onClick={() => props.onChange(option.value)}
            class="flex h-8 items-center gap-1.5 rounded-md px-3 text-muted-foreground text-sm outline-none transition-colors hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring aria-pressed:bg-background aria-pressed:text-foreground aria-pressed:shadow-sm dark:aria-pressed:bg-foreground/15"
          >
            <Show when={option.icon}>
              {(icon) => <Dynamic component={icon()} class="size-4" />}
            </Show>
            {option.label}
          </button>
        )}
      </For>
    </fieldset>
  )
}
