import { useMetadata } from "vike-metadata-solid"
import {
  IconBolt,
  IconLockOpen,
  IconMail,
  IconStack,
  IconTerminal,
} from "@/assets/icons"
import { CopyCommand } from "@/components/copy-command"
import { LandingBackdrop, SectionPattern } from "@/components/landing-backdrop"
import { FeaturesFanSection } from "@/components/landing-sections"
import { LanguageExamples } from "@/components/language-examples"
import { RevealOnView } from "@/components/reveal-on-view"
import { buttonVariants } from "@/components/ui/button"
import { withBasePath } from "@/utils/base-path"
import { cn } from "@/utils/cn"
import getTitle from "@/utils/get-title"

const features = [
  {
    title: "No framework",
    body: "A template is a function that returns a string. Call it from your app and send it with the mailer you already use.",
    icon: IconLockOpen,
    tint: "bg-muted text-foreground",
  },
  {
    title: "Live preview",
    body: "Save and see it. Change variables, switch to mobile width, read the HTML, or send it to a test inbox.",
    icon: IconBolt,
    tint: "bg-muted text-foreground",
  },
  {
    title: "Ready for CI",
    body: "emailfn check renders every template once and fails the build with the file and line that broke.",
    icon: IconStack,
    tint: "bg-muted text-foreground",
  },
] as const

export default function LandingPage() {
  useMetadata({
    title: getTitle("Build email templates"),
    description:
      "A CLI tool for developing, previewing, and sharing pure HTML email templates with live hot-reload.",
  })

  return (
    <div class="relative min-h-[calc(100vh-3.5rem)] bg-background">
      <LandingBackdrop />

      <section class="relative mx-auto max-w-5xl px-4 pt-16 pb-24 md:px-6 md:pt-24">
        <RevealOnView>
          <h1 class="max-w-2xl font-display font-semibold text-[2rem] text-foreground leading-[1.15] tracking-[-0.03em] sm:text-4xl md:text-[2.75rem]">
            Live email previews. <span class="text-foreground/60">Any language.</span>
          </h1>
          <p class="mt-4 max-w-md text-base text-muted-foreground md:text-lg">
            Write emails as plain functions that return HTML. See them update as you save.
          </p>

          <div class="mt-8 max-w-xl rounded-xl border border-border bg-card p-1 shadow-[0_1px_2px_oklch(0.2_0.02_255/0.06),0_8px_24px_-4px_oklch(0.2_0.02_255/0.08)] dark:bg-card/60 dark:shadow-sm">
            <CopyCommand command="bunx emailfn init" label="Copy" class="border-0 bg-transparent" />
          </div>

          <div class="mt-8 flex flex-wrap items-center gap-3">
            <a
              href={withBasePath("/overview/introduction")}
              class={cn(buttonVariants({ size: "lg" }), "gap-2 shadow-sm")}
            >
              <IconTerminal class="size-4 opacity-90" />
              Read the Docs
            </a>
            <a
              href={withBasePath("/templates")}
              class={cn(buttonVariants({ variant: "outline", size: "lg" }), "gap-2 bg-card/50")}
            >
              <IconMail class="size-4 opacity-80" />
              View Templates
            </a>
          </div>
        </RevealOnView>

        <RevealOnView delayMs={120} class="mt-14 md:mt-20">
          <figure class="mx-auto max-w-4xl">
            <div class="overflow-hidden rounded-2xl border border-border bg-card p-1.5 shadow-[0_1px_2px_oklch(0.2_0.02_255/0.06),0_16px_48px_-12px_oklch(0.2_0.02_255/0.14)] dark:bg-card/60 dark:shadow-sm">
              <div class="overflow-hidden rounded-xl border border-border/60 bg-muted/30">
                <img
                  src={withBasePath("/screenshot.png")}
                  alt="The emailfn viewer: a list of templates, an order receipt preview, and its editable variables"
                  width={1280}
                  height={760}
                  class="block h-auto w-full"
                  loading="lazy"
                  decoding="async"
                />
              </div>
            </div>
            <figcaption class="mt-4 text-center text-muted-foreground text-sm">
              Live preview, variables, and test sends in the local dev viewer.
            </figcaption>
          </figure>
        </RevealOnView>
      </section>

      <LanguageExamples />

      <FeaturesFanSection
        features={features}
        title={
          <h2 class="font-display font-semibold text-2xl text-foreground tracking-[-0.02em] md:text-3xl">
            Features
          </h2>
        }
        description="Treat email like the rest of your code."
      />

      <section class="relative border-border border-t bg-background py-24 dark:bg-gradient-to-b dark:from-muted/40 dark:to-background">
        <SectionPattern variant="lines" />
        <div class="relative mx-auto max-w-5xl px-4 md:px-6">
          <RevealOnView>
            <div class="flex flex-col gap-6 rounded-2xl border border-border bg-card p-8 shadow-[0_1px_2px_oklch(0.2_0.02_255/0.05),0_12px_40px_-8px_oklch(0.2_0.02_255/0.12)] md:flex-row md:items-center md:justify-between md:p-10 dark:shadow-sm">
              <div>
                <h2 class="font-display font-semibold text-2xl text-foreground tracking-[-0.02em] md:text-3xl">
                  Get started
                </h2>
                <p class="mt-3 text-muted-foreground">
                  Create your first template, then preview it.
                </p>
              </div>
              <div class="flex w-full max-w-md shrink-0 flex-col gap-3">
                <CopyCommand command="bunx emailfn init" />
                <CopyCommand command="bunx emailfn dev" />
              </div>
            </div>
          </RevealOnView>
        </div>
      </section>
    </div>
  )
}
