import { IconMoon, IconSun } from "@/assets/icons"
import { CommandDialog, CommandEmpty, CommandGroup, CommandInput, CommandItem, CommandList } from "@/components/ui/command"
import { ThemeContextProvider, useThemeContext } from "@/contexts/theme.context"
import getTitle from "@/utils/get-title"
import { createSignal, type FlowProps } from "solid-js"
import { useMetadata } from "vike-metadata-solid"

import "@/styles/app.css"
import "@/styles/prose.css"
import { useDisclosure, useHotkeys } from "bagon-hooks"

useMetadata.setGlobalDefaults({
  title: getTitle("EmailMaker"),
  description: "Develop and test email templates with hot reload and web interface.",
})

function ThemeToggle() {
  const { inferredTheme, toggleTheme } = useThemeContext()

  return (
    <button
      onClick={toggleTheme}
      class="p-2 rounded-md hover:bg-gray-100 dark:hover:bg-gray-800 transition-colors"
      aria-label="Toggle theme"
    >
      {inferredTheme() === "light" ? <IconSun class="w-5 h-5" /> : <IconMoon class="w-5 h-5" />}
    </button>
  )
}

export default function RootLayout(props: FlowProps) {
  const [dialogOpen, dialogActions] = useDisclosure()

  useHotkeys([
    ["meta+k", () => {
      dialogActions.toggle()
      console.log("ass")
    }],
  ])
  // Set up keyboard shortcut listener

  return (
    <ThemeContextProvider>
      <div class="min-h-screen bg-background">
        <nav class="border-b border-border bg-background sticky top-0 z-50">
          <div class="container mx-auto px-4 py-3 flex items-center justify-between">
            <div class="flex items-center space-x-6">
              <a href="/" class="text-lg font-bold text-primary">emailmaker</a>
              <div class="hidden md:flex items-center space-x-6">
                <a href="/docs" class="text-foreground hover:text-primary transition-colors">Docs</a>
                <a href="/templates" class="text-foreground hover:text-primary transition-colors">Templates</a>
              </div>
            </div>
            <div class="flex items-center space-x-4">
              <button
                onClick={() => dialogActions.open()}
                class="relative flex items-center rounded-lg border border-input bg-background px-3 py-2 text-sm text-muted-foreground hover:bg-accent hover:text-accent-foreground"
              >
                <IconSearch />
                
                Search...
                <div class="ml-auto text-xs tracking-widest opacity-60">
                  ⌘K
                </div>
              </button>
              <ThemeToggle />
            </div>
          </div>
        </nav>
        <div class="container mx-auto px-4 py-6">
          {props.children}
        </div>

        <CommandDialog open={dialogOpen()} onOpenChange={dialogActions.set}>
          <CommandInput placeholder="Search..." />
          <CommandList>
            <CommandEmpty>No results found.</CommandEmpty>
            <CommandGroup heading="Pages">
              <CommandItem onSelect={() => { window.location.href = "/"; dialogActions.set(false) }}>Home</CommandItem>
              <CommandItem onSelect={() => { window.location.href = "/docs"; dialogActions.set(false) }}>Documentation</CommandItem>
              <CommandItem onSelect={() => { window.location.href = "/templates"; dialogActions.set(false) }}>Templates</CommandItem>
            </CommandGroup>
          </CommandList>
        </CommandDialog>
      </div>
    </ThemeContextProvider>
  )
}

function Counter() {
  const [count, setCount] = createSignal(0)

  return (
    <button type="button" onClick={() => setCount((count) => count + 1)}>
      Root Counter {count()}
    </button>
  )
}
