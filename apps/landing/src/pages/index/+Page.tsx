import { For } from "solid-js"
import { useMetadata } from "vike-metadata-solid"
import { CopyCommand } from "@/components/copy-command"
import { RevealOnView } from "@/components/reveal-on-view"
import { buttonVariants } from "@/components/ui/button"
import getTitle from "@/utils/get-title"
import { cn } from "@/utils/cn"
import { withBasePath } from "@/utils/base-path"

const features = [
  {
    title: "Zero Framework Lock-in",
    body: "Write pure HTML. Works with any stack — React, Vue, Svelte, Solid, or vanilla.",
  },
  {
    title: "Live Preview",
    body: "Hot-reload your emails as you code. Built-in viewer with variable editing.",
  },
  {
    title: "Multi-Language",
    body: "TypeScript, Python, Go, Rust, and more. Same templates, any language.",
  },
] as const

const steps = [
  { step: "01", title: "Write a template", detail: "Author HTML in your repo with typed render functions." },
  { step: "02", title: "Preview it", detail: "Run the dev server and iterate with live reload." },
  { step: "03", title: "Ship it", detail: "Export HTML or pull templates into your app via the registry." },
] as const

export default function LandingPage() {
  useMetadata({
    title: getTitle("Build email templates"),
    description:
      "A CLI tool for developing, previewing, and sharing pure HTML email templates with live hot-reload.",
  })

  return (
    <div class="min-h-[calc(100vh-3.5rem)] bg-background">
      <div
        aria-hidden
        class="pointer-events-none fixed inset-0 -z-10 bg-[radial-gradient(ellipse_80%_50%_at_50%_-20%,oklch(0.55_0.04_80/0.06),transparent)]"
      />

      <section class="mx-auto max-w-5xl px-4 pb-24 pt-20 md:px-6 md:pt-28">
        <RevealOnView>
          <p class="mb-4 font-mono text-muted-foreground text-xs uppercase tracking-[0.2em]">
            CLI for email templates
          </p>
          <h1 class="max-w-3xl font-serif text-4xl tracking-tight text-foreground md:text-5xl md:leading-[1.1]">
            emailfn
          </h1>
          <p class="mt-6 max-w-2xl text-lg text-foreground/90 md:text-xl">
            Build email templates. No framework required.
          </p>
          <p class="mt-4 max-w-2xl text-base leading-relaxed text-muted-foreground">
            A CLI tool for developing, previewing, and sharing pure HTML email templates with live
            hot-reload.
          </p>

          <div class="mt-10 max-w-xl">
            <CopyCommand command="npx emailfn dev" label="Copy" />
          </div>

          <div class="mt-8 flex flex-wrap gap-3">
            <a
              href={withBasePath("/overview/introduction")}
              class={cn(buttonVariants({ size: "lg" }))}
            >
              Read the Docs
            </a>
            <a
              href={withBasePath("/templates")}
              class={cn(buttonVariants({ variant: "outline", size: "lg" }))}
            >
              View Templates
            </a>
          </div>
        </RevealOnView>
      </section>

      <section class="border-t border-border/80 bg-muted/20 py-24">
        <div class="mx-auto max-w-5xl px-4 md:px-6">
          <RevealOnView>
            <h2 class="font-serif text-2xl tracking-tight text-foreground md:text-3xl">Features</h2>
            <p class="mt-3 max-w-xl text-muted-foreground">
              Everything you need to treat email like application code.
            </p>
          </RevealOnView>

          <div class="mt-12 grid gap-4 md:grid-cols-3">
            <For each={features}>
              {(feature, index) => (
                <RevealOnView delayMs={index() * 80}>
                  <article class="h-full rounded-lg border border-border bg-card p-6 md:p-8">
                    <h3 class="font-medium text-foreground">{feature.title}</h3>
                    <p class="mt-3 text-muted-foreground text-sm leading-relaxed">{feature.body}</p>
                  </article>
                </RevealOnView>
              )}
            </For>
          </div>
        </div>
      </section>

      <section class="py-24">
        <div class="mx-auto max-w-5xl px-4 md:px-6">
          <RevealOnView>
            <h2 class="font-serif text-2xl tracking-tight text-foreground md:text-3xl">How it works</h2>
          </RevealOnView>
          <ol class="mt-12 grid gap-6 md:grid-cols-3">
            <For each={steps}>
              {(item, index) => (
                <RevealOnView delayMs={index() * 80}>
                  <li class="rounded-lg border border-border bg-background p-6">
                    <span class="font-mono text-muted-foreground text-xs">{item.step}</span>
                    <h3 class="mt-2 font-medium text-foreground">{item.title}</h3>
                    <p class="mt-2 text-muted-foreground text-sm leading-relaxed">{item.detail}</p>
                  </li>
                </RevealOnView>
              )}
            </For>
          </ol>
        </div>
      </section>

      <section class="border-t border-border/80 py-24">
        <div class="mx-auto max-w-5xl px-4 md:px-6">
          <RevealOnView>
            <h2 class="font-serif text-2xl tracking-tight text-foreground md:text-3xl">Quick install</h2>
            <p class="mt-3 text-muted-foreground">Start a local preview server in one command.</p>
            <div class="mt-8 max-w-xl">
              <CopyCommand command="npx emailfn dev" />
            </div>
          </RevealOnView>
        </div>
      </section>
    </div>
  )
}