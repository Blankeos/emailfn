import { type Component, For, type JSX } from "solid-js"
import { SectionPattern } from "@/components/landing-backdrop"
import { RevealOnView } from "@/components/reveal-on-view"
import { cn } from "@/utils/cn"

type FeatureItem = {
  title: string
  body: string
  icon: Component<{ class?: string }>
  tint: string
}

function FeatureIcon(props: { icon: Component<{ class?: string }>; class?: string }) {
  const Icon = props.icon
  return <Icon class={cn("size-5", props.class)} />
}

const featureArc = [
  "md:translate-y-10 md:-rotate-[2.5deg] md:origin-bottom-left",
  "md:-translate-y-2 md:scale-[1.03] md:z-10",
  "md:translate-y-12 md:rotate-[2.5deg] md:origin-bottom-right",
] as const

export function FeaturesFanSection(props: {
  features: readonly FeatureItem[]
  title: JSX.Element
  description: JSX.Element
}) {
  return (
    <section class="relative border-border border-t bg-[oklch(0.955_0.01_250)] py-20 md:py-28 dark:bg-muted/30">
      <SectionPattern variant="dots" />
      <div
        aria-hidden
        class="-translate-x-1/2 pointer-events-none absolute top-[38%] left-1/2 hidden h-[min(420px,50vw)] w-[min(900px,95%)] md:block"
      >
        <svg
          class="h-full w-full text-border"
          viewBox="0 0 900 280"
          fill="none"
          preserveAspectRatio="none"
        >
          <path
            d="M 40 220 Q 450 40 860 220"
            stroke="currentColor"
            stroke-width="1"
            stroke-dasharray="6 10"
            class="opacity-60"
          />
        </svg>
      </div>

      <div class="relative mx-auto max-w-6xl px-4 md:px-8">
        <div class="flex flex-col gap-10 md:flex-row md:items-end md:justify-between">
          <RevealOnView class="max-w-md md:pb-6">
            {props.title}
            <p class="mt-3 text-muted-foreground leading-relaxed">{props.description}</p>
          </RevealOnView>
        </div>

        <div class="relative mt-10 flex flex-col gap-6 md:flex-row md:items-end md:justify-center md:gap-5 lg:gap-8">
          <For each={props.features}>
            {(feature, index) => (
              <RevealOnView
                delayMs={index() * 100}
                class={cn("w-full md:max-w-[17.5rem] lg:max-w-[19rem]", featureArc[index()] ?? "")}
              >
                <article
                  class={cn(
                    "group relative overflow-hidden rounded-2xl border border-border bg-card p-6 shadow-[0_1px_2px_oklch(0.2_0.02_255/0.04),0_8px_24px_-4px_oklch(0.2_0.02_255/0.08)] transition-[transform,box-shadow] duration-500 hover:shadow-[0_4px_12px_oklch(0.2_0.02_255/0.06),0_20px_40px_-8px_oklch(0.2_0.02_255/0.12)]",
                    index() === 1 && "md:border-foreground/15 md:bg-card"
                  )}
                >
                  <span
                    aria-hidden
                    class="-right-3 -top-4 pointer-events-none absolute select-none font-display font-semibold text-[5rem] text-foreground/[0.04] leading-none"
                  >
                    {index() + 1}
                  </span>
                  <div
                    class={cn(
                      "relative mb-5 inline-flex size-11 items-center justify-center rounded-xl ring-1 ring-black/5 ring-inset dark:ring-white/10",
                      feature.tint
                    )}
                  >
                    <FeatureIcon icon={feature.icon} />
                  </div>
                  <h3 class="relative font-medium text-foreground">{feature.title}</h3>
                  <p class="relative mt-3 text-muted-foreground text-sm leading-relaxed">
                    {feature.body}
                  </p>
                </article>
              </RevealOnView>
            )}
          </For>
        </div>
      </div>
    </section>
  )
}
