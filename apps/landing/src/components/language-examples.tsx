import { languageExamples } from "@velite"
import { createSignal, For } from "solid-js"
import { LanguageLogo } from "@/components/language-logo"
import { withBasePath } from "@/utils/base-path"

const languages = [
  { id: "typescript", label: "TypeScript", file: "welcome.ts" },
  { id: "python", label: "Python", file: "welcome.py" },
  { id: "go", label: "Go", file: "welcome.go" },
  { id: "rust", label: "Rust", file: "welcome.rs" },
  { id: "ruby", label: "Ruby", file: "welcome.rb" },
  { id: "php", label: "PHP", file: "welcome.php" },
  { id: "java", label: "Java", file: "welcome.java" },
  { id: "csharp", label: "C#", file: "welcome.cs" },
  { id: "dart", label: "Dart", file: "welcome.dart" },
  { id: "blood", label: "Blood", file: "welcome.blood" },
] as const

const htmlByLanguage = new Map(languageExamples.map((item) => [item.language, item.html]))

/** The same template in every language. */
export function LanguageExamples() {
  const [selected, setSelected] = createSignal(0)
  const language = () => languages[selected()]
  const tabs: HTMLButtonElement[] = []

  function onKeyDown(event: KeyboardEvent) {
    const last = languages.length - 1
    const next = selected() === last ? 0 : selected() + 1
    const previous = selected() === 0 ? last : selected() - 1
    const target = {
      ArrowDown: next,
      ArrowRight: next,
      ArrowUp: previous,
      ArrowLeft: previous,
      Home: 0,
      End: last,
    }[event.key]
    if (target === undefined) return
    event.preventDefault()
    setSelected(target)
    tabs[target].focus()
  }

  return (
    <div class="grid gap-x-16 gap-y-6 lg:grid-cols-[15rem_minmax(0,1fr)]">
      <div
        role="tablist"
        aria-label="Language"
        class="no-scrollbar -mx-4 flex gap-x-6 overflow-x-auto px-4 lg:mx-0 lg:flex-col lg:overflow-visible lg:px-0"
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
              class="flex shrink-0 items-center gap-3 rounded-md py-1.5 text-left font-medium text-muted-foreground/75 text-xl leading-7 tracking-[-0.02em] outline-none transition-colors hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring aria-selected:text-foreground lg:gap-4 lg:text-2xl lg:leading-8"
              onClick={() => setSelected(index())}
            >
              <LanguageLogo language={item.id} colored={selected() === index()} />
              {item.label}
            </button>
          )}
        </For>
      </div>

      <div
        id="language-example"
        role="tabpanel"
        aria-labelledby={`language-${language().id}`}
        class="surface min-w-0 rounded-3xl"
      >
        <div class="flex items-center justify-between gap-4 px-6 pt-5 text-[13px] text-muted-foreground md:px-8 md:pt-7">
          <span class="font-mono">{language().file}</span>
          <a
            href={withBasePath(`/conventions/${language().id}`)}
            class="rounded underline-offset-4 outline-none transition-colors hover:text-foreground hover:underline focus-visible:ring-2 focus-visible:ring-ring"
          >
            {language().label} guide
          </a>
        </div>
        {/* The tallest example (Rust and Go, 17 lines) sets the height, so tabs never jump. */}
        <div
          class="overflow-x-auto px-6 pt-4 pb-6 font-mono text-[13px] leading-[1.7] md:px-8 md:pb-8 lg:h-[27rem] [&_pre]:outline-none"
          innerHTML={htmlByLanguage.get(language().id)}
        />
      </div>
    </div>
  )
}
