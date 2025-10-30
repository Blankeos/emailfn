import { IconSearch } from "@/assets/icons"
import { useSearchContext } from "@/contexts/search.context"
import { getRoute } from "@/route-tree.gen"
import { veliteRoute } from "@/velite-route.gen"
import { useDisclosure, useHotkeys } from "bagon-hooks"
import { createMemo, createSignal, Show } from "solid-js"
import { navigate } from "vike/client/router"
import { Button } from "./ui/button"
import {
  Command,
  CommandDialog,
  CommandEmpty,
  CommandGroup,
  CommandInput,
  CommandItem,
  CommandList,
} from "./ui/command"

const mainCommands = [
  { name: "Home", href: getRoute("/") },
  { name: "Documentation", href: veliteRoute("/docs/overview/introduction") },
  { name: "Templates", href: getRoute("/templates") },
]

export function MainSearch() {
  const [dialogOpen, dialogActions] = useDisclosure()

  useHotkeys([
    [
      "meta+k",
      () => {
        dialogActions.toggle()
      },
    ],
  ])

  const [query, setQuery] = createSignal("")
  const [docsResults, setDocsResults] = createSignal<ReturnType<typeof searchDocs>>([])
  const { searchDocs, docsIndexIsReady } = useSearchContext()

  const filteredMainCommands = createMemo(() => {
    const q = query().toLowerCase()
    if (!q) return mainCommands
    return mainCommands.filter((cmd) => cmd.name.toLowerCase().includes(q))
  })

  const noResults = createMemo(() => {
    return filteredMainCommands().length === 0 && docsResults().length === 0
  })

  function handleCommandInput(value: string) {
    setQuery(value)

    if (!value) {
      clearResults()
    } else {
      const _docsResults = searchDocs(value)
      setDocsResults(_docsResults)
    }
  }
  function clearResults() {
    setQuery("")
    setDocsResults([])
  }

  return (
    <>
      <Button variant="secondary" onClick={() => dialogActions.open()}>
        <IconSearch />
        Search...
        <div class="ml-auto text-xs tracking-widest opacity-60">⌘K</div>
      </Button>

      <CommandDialog open={dialogOpen()} onOpenChange={dialogActions.set}>
        <Command shouldFilter={false}>
          <CommandInput placeholder="Search..." onValueChange={handleCommandInput} />
          <CommandList>
            <Show when={noResults()}>
              <CommandEmpty>No results found.</CommandEmpty>
            </Show>

            <Show when={filteredMainCommands().length > 0}>
              <CommandGroup heading="Pages">
                {filteredMainCommands().map((cmd) => (
                  <CommandItem
                    onSelect={() => {
                      navigate(cmd.href)
                      dialogActions.set(false)
                      clearResults()
                    }}
                  >
                    {cmd.name}
                  </CommandItem>
                ))}
              </CommandGroup>
            </Show>

            <Show when={docsResults().length > 0}>
              <CommandGroup heading="Documentation">
                {docsResults().map((doc) => (
                  <CommandItem
                    onSelect={() => {
                      navigate(`/${doc.slug}`)
                      dialogActions.set(false)
                      clearResults()
                    }}
                    class="flex flex-col justify-start items-start text-start"

                  >
                    <span class="text-start">
                    {doc.title}
                    </span>
                    <Show when={doc.highlights && doc.highlights.length > 0}>
                      <div
                        class="text-xs text-muted-foreground line-clamp-2"
                        innerHTML={doc.highlights?.join(' … ')}
                      />
                    </Show>
                  </CommandItem>
                ))}
              </CommandGroup>
            </Show>
          </CommandList>
        </Command>
      </CommandDialog>
    </>
  )
}
