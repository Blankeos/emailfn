import { useClipboard } from "bagon-hooks"
import { useMetadata } from "vike-metadata-solid"
import { IconCheck, IconCopy } from "@/assets/icons"
import { Button } from "@/components/ui/button"
import getTitle from "@/utils/get-title"
import { veliteRoute } from "@/velite-route.gen"

export default function Page() {
  useMetadata({
    title: getTitle("Home"),
  })

  const { copy, copied } = useClipboard()

  return (
    <>
      <div class="mx-auto max-w-5xl p-12 py-14">
        <header class="mb-12 text-center">
          <h1 class="mb-4 bg-gradient-to-r from-primary to-blue-600 bg-clip-text font-extrabold text-5xl text-transparent">
            EmailMaker
          </h1>
          <p class="mx-auto max-w-2xl text-md text-muted-foreground">
            Develop pure HTML email templates with live preview, no frameworks needed.
          </p>
        </header>

        <section class="mb-5">
          <div class="rounded-xl border bg-card p-6">
            <div class="flex items-center gap-4">
              <code class="flex w-max flex-1 items-center justify-center gap-2 rounded-lg bg-muted px-4 py-2 text-sm">
                npx emailmaker dev --dir src/server/lib/emails
                <button
                  class="transition active:scale-95"
                  onClick={() => copy("npx emailmaker dev --dir src/server/lib/emails")}
                >
                  {copied() ? <IconCheck /> : <IconCopy />}
                </button>
              </code>
            </div>
            <p class="mt-2 text-center text-amber-400 text-sm">
              Opens at <code class="rounded px-2 py-1">http://localhost:3333</code>
            </p>
          </div>
        </section>

        <section class="mb-12 text-center">
          <div class="inline-flex gap-4">
            <Button as="a" href={veliteRoute("/docs/overview/introduction")}>
              <svg class="h-5 w-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path
                  stroke-linecap="round"
                  stroke-linejoin="round"
                  stroke-width="2"
                  d="M12 6.253v13m0-13C10.832 5.477 9.246 5 7.5 5S4.168 5.477 3 6.253v13C4.168 18.477 5.754 18 7.5 18s3.332.477 4.5 1.253m0-13C13.168 5.477 14.754 5 16.5 5c1.747 0 3.332.477 4.5 1.253v13C19.832 18.477 18.247 18 16.5 18c-1.746 0-3.332.477-4.5 1.253"
                />
              </svg>
              Read the Docs
            </Button>
            <Button as="a" href="/templates" variant="secondary">
              <svg class="h-5 w-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path
                  stroke-linecap="round"
                  stroke-linejoin="round"
                  stroke-width="2"
                  d="M19 11H5m14 0a2 2 0 012 2v6a2 2 0 01-2 2H5a2 2 0 01-2-2v-6a2 2 0 012-2m14 0V9a2 2 0 00-2-2M5 11V9a2 2 0 012-2m0 0V5a2 2 0 012-2h6a2 2 0 012 2v2M7 7h10"
                />
              </svg>
              View Templates
            </Button>
          </div>
        </section>

        <section class="mb-12 grid gap-6 md:grid-cols-3">
          <div class="rounded-xl border bg-card p-6 transition-shadow hover:shadow-md">
            <div class="mb-4 flex h-12 w-12 items-center justify-center rounded-full bg-primary/10">
              <svg
                class="h-6 w-6 text-primary"
                fill="none"
                stroke="currentColor"
                viewBox="0 0 24 24"
              >
                <path
                  stroke-linecap="round"
                  stroke-linejoin="round"
                  stroke-width="2"
                  d="M10 20l4-16m4 4l4 4-4 4M6 16l-4-4 4-4"
                />
              </svg>
            </div>
            <h3 class="mb-2 font-semibold text-lg">Pure HTML + JS Functions</h3>
            <p class="text-muted-foreground">
              Use in React, Solid, Svelte, Vue, or vanilla HTML—no lock-in.
            </p>
          </div>

          <div class="rounded-xl border bg-card p-6 transition-shadow hover:shadow-md">
            <div class="mb-4 flex h-12 w-12 items-center justify-center rounded-full bg-green-500/10">
              <svg
                class="h-6 w-6 text-green-600"
                fill="none"
                stroke="currentColor"
                viewBox="0 0 24 24"
              >
                <path
                  stroke-linecap="round"
                  stroke-linejoin="round"
                  stroke-width="2"
                  d="M15 12a3 3 0 11-6 0 3 3 0 016 0z"
                />
                <path
                  stroke-linecap="round"
                  stroke-linejoin="round"
                  stroke-width="2"
                  d="M2.458 12C3.732 7.943 7.523 5 12 5c4.478 0 8.268 2.943 9.542 7-1.274 4.057-5.064 7-9.542 7-4.477 0-8.268-2.943-9.542-7z"
                />
              </svg>
            </div>
            <h3 class="mb-2 font-semibold text-lg">Live Preview</h3>
            <p class="text-muted-foreground">
              See changes instantly as you edit, no manual refresh needed.
            </p>
          </div>

          <div class="rounded-xl border bg-card p-6 transition-shadow hover:shadow-md">
            <div class="mb-4 flex h-12 w-12 items-center justify-center rounded-full bg-purple-500/10">
              <svg
                class="h-6 w-6 text-purple-600"
                fill="none"
                stroke="currentColor"
                viewBox="0 0 24 24"
              >
                <path
                  stroke-linecap="round"
                  stroke-linejoin="round"
                  stroke-width="2"
                  d="M9 3v2m6-2v2M9 19v2m6-2v2M5 9H3m2 6H3m18-6h-2m2 6h-2M7 19h10a2 2 0 002-2V7a2 2 0 00-2-2H7a2 2 0 00-2 2v10a2 2 0 002 2zM9 9h6v6H9V9z"
                />
              </svg>
            </div>
            <h3 class="mb-2 font-semibold text-lg">Minimal Single Binary</h3>
            <p class="text-muted-foreground">
              One portable executable—no extra dependencies to install. Only runs in dev.
            </p>
          </div>
        </section>
      </div>
    </>
  )
}
