import { createSignal, For } from "solid-js"
import { useMetadata } from "vike-metadata-solid"
import { AgentSession } from "@/components/agent-session"
import { AppCall } from "@/components/app-call"
import { CopyCommand, CopyPrompt } from "@/components/copy-command"
import { EmailThumbnail } from "@/components/email-thumbnail"
import { LanguageExamples } from "@/components/language-examples"
import { LivePreview } from "@/components/live-preview"
import { Playground } from "@/components/playground"
import { SiteFooter } from "@/components/site-footer"
import { withBasePath } from "@/utils/base-path"
import { emailTemplates } from "@/utils/email-templates"

const FIRST_TEMPLATE = "receipt"

const commands = [
  { name: "init", what: "Adds a welcome email to start from." },
  { name: "dev", what: "Starts the viewer on your emails folder." },
  {
    name: "check",
    what: "Renders every email once. Put it in CI and a broken one fails the build.",
  },
  { name: "render welcome", what: "Prints one email's HTML. No browser needed." },
]

export default function LandingPage() {
  useMetadata({
    title: "emailfn: Storybook for your email templates",
    description:
      "Preview email templates as you write them. Just JavaScript, or Go, Python, Rust and six more. No special framework.",
  })

  const [playing, setPlaying] = createSignal<{ template: string; values: Record<string, unknown> }>(
    {
      template: FIRST_TEMPLATE,
      values: emailTemplates.find((template) => template.slug === FIRST_TEMPLATE)?.props ?? {},
    }
  )

  return (
    <>
      <main class="mx-auto max-w-[78rem] px-4 md:px-6">
        <section class="pt-14 pb-10 md:pt-24 md:pb-14">
          <h1 class="max-w-[13ch] text-balance font-semibold text-[clamp(2.75rem,7.2vw,5.5rem)] leading-[0.98] tracking-[-0.045em]">
            Storybook for your email templates.
          </h1>
          <div class="mt-8 flex flex-col gap-7 md:mt-10 md:flex-row md:items-end md:justify-between">
            <p class="text-lg text-muted-foreground leading-snug tracking-[-0.01em] md:text-xl">
              <span class="text-foreground">Just JavaScript.</span> <br class="sm:hidden" />
              Or Go, Python, Rust and six more.
              <br />
              <span class="text-foreground">No special framework.</span>
            </p>
            <CopyCommand command="bunx emailfn init" class="w-full sm:w-72" />
          </div>
        </section>

        <Playground
          template={FIRST_TEMPLATE}
          onRender={(template, values) => setPlaying({ template, values })}
        />

        <section class="pt-24 md:pt-36">
          <LivePreview />
        </section>

        <section class="grid gap-x-16 gap-y-8 pt-24 md:pt-36 lg:grid-cols-[minmax(0,2fr)_minmax(0,3fr)]">
          <div>
            <h2 class="title">It's just a function.</h2>
            <p class="mt-4 max-w-[40ch] text-muted-foreground leading-relaxed">
              Your app imports the file you previewed, calls it, and sends the string with the
              mailer you already have. Change a value in the playground and it changes here.
            </p>
          </div>
          <div class="surface min-w-0 rounded-3xl p-6 md:p-8">
            <AppCall template={playing().template} values={playing().values} />
          </div>
        </section>

        <section class="pt-24 md:pt-36">
          <h2 class="title max-w-[20ch]">Write it in the language you ship.</h2>
          <p class="mt-4 mb-8 max-w-[52ch] text-muted-foreground leading-relaxed md:mb-12">
            The same email, ten ways. The types become the variables you edit.
          </p>
          <LanguageExamples />
        </section>

        <section class="grid gap-x-16 gap-y-14 pt-24 md:pt-36 lg:grid-cols-[minmax(0,2fr)_minmax(0,3fr)]">
          <div>
            <h2 class="title">Your agents will know.</h2>
            <p class="mt-4 max-w-[40ch] text-muted-foreground leading-relaxed">
              Paste this. The CLI teaches them the rest.
            </p>
            <CopyPrompt class="mt-6 max-w-[26rem]" />
          </div>
          <AgentSession />
        </section>

        <section class="pt-24 md:pt-36">
          <div class="flex flex-wrap items-end justify-between gap-x-8 gap-y-3">
            <h2 class="title">Ten emails to copy.</h2>
            <a
              href={withBasePath("/templates")}
              class="rounded text-muted-foreground text-sm underline-offset-4 outline-none transition-colors hover:text-foreground hover:underline focus-visible:ring-2 focus-visible:ring-ring"
            >
              See them all
            </a>
          </div>
          {/* The negative margins leave room for the shadows inside the scroller. */}
          <div class="no-scrollbar -mx-4 mt-6 flex snap-x scroll-px-4 gap-4 overflow-x-auto px-4 pt-2 pb-10 md:mx-0 md:mt-10 md:grid md:grid-cols-5 md:gap-x-5 md:gap-y-8 md:overflow-visible md:px-0 md:pb-0">
            <For each={emailTemplates}>
              {(template) => (
                <a
                  href={withBasePath(`/templates/${template.slug}`)}
                  class="group w-[13.5rem] shrink-0 snap-start rounded-2xl outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-4 focus-visible:ring-offset-background md:w-auto"
                >
                  <EmailThumbnail
                    template={template}
                    class="aspect-[4/5] transition-transform duration-200 ease-out group-hover:-translate-y-1"
                  />
                  <span class="mt-3 block text-[13px] text-muted-foreground transition-colors group-hover:text-foreground">
                    {template.title}
                  </span>
                </a>
              )}
            </For>
          </div>
        </section>

        <section class="pt-24 pb-20 md:pt-36 md:pb-28">
          <h2 class="title">Four commands.</h2>
          <dl class="mt-8 space-y-6 md:mt-10 md:space-y-3">
            <For each={commands}>
              {(command) => (
                <div class="grid items-center gap-x-8 gap-y-2.5 md:grid-cols-[18rem_1fr]">
                  <dt>
                    <CopyCommand command={`bunx emailfn ${command.name}`} class="w-full" />
                  </dt>
                  <dd class="text-muted-foreground">{command.what}</dd>
                </div>
              )}
            </For>
          </dl>
          <p class="mt-8 text-muted-foreground text-sm">
            emailfn runs on{" "}
            <a
              href="https://bun.sh"
              class="text-foreground underline decoration-border underline-offset-4 hover:decoration-current"
            >
              Bun
            </a>
            . Your app doesn't have to.
          </p>
        </section>
      </main>
      <SiteFooter />
    </>
  )
}
