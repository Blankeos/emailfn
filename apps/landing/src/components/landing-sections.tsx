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

type StepItem = {
  step: string
  title: string
  detail: string
  icon: Component<{ class?: string }>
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

          <p class="font-mono text-muted-foreground/70 text-xs uppercase tracking-[0.2em] md:pb-2 md:text-right">
            01 — toolkit
          </p>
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

const stepLift = ["md:translate-y-8", "md:-translate-y-6", "md:translate-y-10"] as const

export function StepsArcSection(props: {
  steps: readonly StepItem[]
  title: JSX.Element
  description: JSX.Element
}) {
  return (
    <section class="relative overflow-hidden py-20 md:py-28">
      <SectionPattern variant="grid" />
      <div
        aria-hidden
        class="pointer-events-none absolute inset-x-0 top-[42%] hidden h-px md:block"
      >
        <div class="mx-auto h-px max-w-4xl bg-gradient-to-r from-transparent via-border to-transparent" />
      </div>

      <div class="relative mx-auto max-w-6xl px-4 md:px-8">
        <RevealOnView class="mx-auto max-w-2xl text-center md:max-w-none md:text-left">
          <div class="md:flex md:items-end md:justify-between md:gap-8">
            <div>
              {props.title}
              <p class="mt-3 text-muted-foreground">{props.description}</p>
            </div>
            <p class="mt-4 font-mono text-muted-foreground/70 text-xs uppercase tracking-[0.2em] md:mt-0 md:shrink-0">
              02 — flow
            </p>
          </div>
        </RevealOnView>

        <div class="relative mt-16 md:mt-24">
          <div
            aria-hidden
            class="-translate-y-1/2 pointer-events-none absolute top-1/2 right-[8%] left-[8%] hidden md:block"
          >
            <svg
              viewBox="0 0 800 120"
              class="h-24 w-full text-primary/25 dark:text-foreground/15"
              fill="none"
            >
              <path
                d="M 20 90 C 200 10, 600 10, 780 90"
                stroke="currentColor"
                stroke-width="2"
                stroke-linecap="round"
              />
              <circle cx="20" cy="90" r="4" fill="currentColor" />
              <circle cx="400" cy="35" r="4" fill="currentColor" />
              <circle cx="780" cy="90" r="4" fill="currentColor" />
            </svg>
          </div>

          <ol class="relative grid gap-8 md:grid-cols-3 md:gap-6">
            <For each={props.steps}>
              {(item, index) => (
                <RevealOnView
                  delayMs={index() * 120}
                  class={cn("md:flex md:flex-col", stepLift[index()] ?? "")}
                >
                  <li class="relative flex flex-col md:items-center md:text-center">
                    <div class="mb-6 flex items-center gap-4 md:mb-8 md:flex-col md:gap-3">
                      <div class="relative flex size-14 shrink-0 items-center justify-center rounded-2xl border border-border bg-card shadow-sm md:size-16">
                        <FeatureIcon icon={item.icon} class="size-6" />
                        <span class="-bottom-2 -translate-x-1/2 md:-bottom-3 absolute left-1/2 rounded-full border border-border bg-background px-2 py-0.5 font-mono text-[10px] text-muted-foreground tabular-nums">
                          {item.step}
                        </span>
                      </div>
                      <div aria-hidden class="h-px flex-1 bg-border md:hidden" />
                    </div>
                    <h3 class="font-medium text-foreground md:max-w-[14rem]">{item.title}</h3>
                    <p class="mt-2 text-muted-foreground text-sm leading-relaxed md:max-w-[15rem]">
                      {item.detail}
                    </p>
                  </li>
                </RevealOnView>
              )}
            </For>
          </ol>
        </div>
      </div>
    </section>
  )
}
