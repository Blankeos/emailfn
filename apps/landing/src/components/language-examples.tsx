import { languageExamples } from "@velite"
import { createSignal, For, Show } from "solid-js"
import { RevealOnView } from "@/components/reveal-on-view"
import { withBasePath } from "@/utils/base-path"
import { cn } from "@/utils/cn"

const languages = [
  { id: "typescript", label: "TypeScript", file: "welcome.ts", toggle: "newUser" },
  { id: "python", label: "Python", file: "welcome.py", toggle: "new_user" },
  { id: "go", label: "Go", file: "welcome.go", toggle: "newUser" },
  { id: "rust", label: "Rust", file: "welcome.rs", toggle: "new_user" },
  { id: "ruby", label: "Ruby", file: "welcome.rb", toggle: "new_user" },
  { id: "php", label: "PHP", file: "welcome.php", toggle: "newUser" },
  { id: "java", label: "Java", file: "welcome.java", toggle: "newUser" },
  { id: "csharp", label: "C#", file: "welcome.cs", toggle: "newUser" },
  { id: "dart", label: "Dart", file: "welcome.dart", toggle: "newUser" },
] as const

const htmlByLanguage = new Map(languageExamples.map((item) => [item.language, item.html]))

/** The same template in every language, next to a preview driven by its two variables. */
export function LanguageExamples() {
  const [selected, setSelected] = createSignal(0)
  const [name, setName] = createSignal("Ada")
  const [newUser, setNewUser] = createSignal(true)
  const language = () => languages[selected()]
  const tabs: HTMLButtonElement[] = []

  function onKeyDown(event: KeyboardEvent) {
    const last = languages.length - 1
    const next = {
      ArrowRight: selected() === last ? 0 : selected() + 1,
      ArrowLeft: selected() === 0 ? last : selected() - 1,
      Home: 0,
      End: last,
    }[event.key]
    if (next === undefined) return
    event.preventDefault()
    setSelected(next)
    tabs[next].focus()
  }

  return (
    <section class="relative border-border border-t py-20 md:py-28">
      <div class="mx-auto max-w-6xl px-4 md:px-8">
        <RevealOnView>
          <h2 class="font-display font-semibold text-2xl text-foreground tracking-[-0.02em] md:text-3xl">
            Write it in the language you ship
          </h2>
          <p class="mt-3 max-w-lg text-muted-foreground leading-relaxed">
            Types become editable variables. Pick a language, then try them.
          </p>

          <div
            role="tablist"
            aria-label="Language"
            class="-mx-4 mt-8 flex gap-1 overflow-x-auto px-4 py-1 md:mx-0 md:flex-wrap md:px-0"
            onKeyDown={onKeyDown}
          >
            <For each={languages}>
              {(item, index) => (
                <button
                  ref={(element) => {
                    tabs[index()] = element
                  }}
                  type="button"
                  role="tab"
                  id={`language-${item.id}`}
                  aria-selected={selected() === index()}
                  aria-controls="language-example"
                  tabIndex={selected() === index() ? 0 : -1}
                  class={cn(
                    "h-9 shrink-0 rounded-md px-3 text-sm outline-none transition-colors duration-150 ease-out focus-visible:ring-2 focus-visible:ring-ring",
                    selected() === index()
                      ? "bg-primary font-medium text-primary-foreground"
                      : "text-muted-foreground hover:bg-muted hover:text-foreground"
                  )}
                  onClick={() => setSelected(index())}
                >
                  {item.label}
                </button>
              )}
            </For>
          </div>

          <div
            id="language-example"
            role="tabpanel"
            aria-labelledby={`language-${language().id}`}
            class="mt-4 grid overflow-hidden rounded-xl border border-border bg-card lg:grid-cols-[minmax(0,3fr)_minmax(0,2fr)]"
          >
            <div class="flex min-w-0 flex-col bg-[#282c34]">
              <div class="flex h-11 items-center justify-between gap-4 border-white/10 border-b px-5 text-xs">
                <span class="font-mono text-[#abb2bf]">{language().file}</span>
                <a
                  href={withBasePath(`/conventions/${language().id}`)}
                  class="rounded text-[#abb2bf] underline-offset-4 outline-none hover:text-white hover:underline focus-visible:ring-2 focus-visible:ring-white"
                >
                  {language().label} guide
                </a>
              </div>
              {/* The tallest example (Rust and Go, 17 lines) sets the height, so tabs never jump. */}
              <div
                class="overflow-x-auto p-5 font-mono text-[13px] leading-[1.6] lg:h-[24.5rem] [&_pre]:m-0! [&_pre]:bg-transparent! [&_pre]:outline-none"
                innerHTML={htmlByLanguage.get(language().id)}
              />
            </div>

            <div class="flex min-w-0 flex-col border-border border-t lg:border-t-0 lg:border-l">
              <div class="flex h-11 items-center border-border border-b px-5 font-medium text-foreground text-xs">
                Preview
              </div>
              <div class="grid min-h-40 flex-1 place-items-center bg-muted/50 p-6">
                <p
                  aria-live="polite"
                  class="w-full max-w-xs break-words rounded-lg border border-zinc-200 bg-white p-6 font-semibold text-xl text-zinc-950"
                >
                  {newUser() ? "Welcome" : "Welcome back"}, {name()}
                </p>
              </div>
              <div class="flex flex-col gap-4 border-border border-t p-5">
                <label class="flex flex-col gap-2 text-foreground text-sm">
                  name
                  <input
                    type="text"
                    value={name()}
                    maxLength={40}
                    autocomplete="off"
                    onInput={(event) => setName(event.currentTarget.value)}
                    class="h-10 rounded-md border border-border bg-background px-3 outline-none transition-colors duration-150 ease-out focus-visible:ring-2 focus-visible:ring-ring"
                  />
                </label>
                <label class="flex min-h-6 cursor-pointer items-center justify-between gap-4 text-foreground text-sm">
                  {language().toggle}
                  <span class="flex items-center gap-2 text-muted-foreground">
                    <Show when={newUser()} fallback="false">
                      true
                    </Show>
                    <input
                      type="checkbox"
                      checked={newUser()}
                      onChange={(event) => setNewUser(event.currentTarget.checked)}
                      class="size-4 accent-primary"
                    />
                  </span>
                </label>
              </div>
            </div>
          </div>
        </RevealOnView>
      </div>
    </section>
  )
}
