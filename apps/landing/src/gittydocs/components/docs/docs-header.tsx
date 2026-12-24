import { createEffect, createSignal, onCleanup } from "solid-js"
import { IconMenu, IconSearch } from "@/assets/icons"
import { GITHUB_URL, SiteNav } from "@/components/site-nav"
import { Button } from "@/components/ui/button"
import {
  Drawer,
  DrawerContent,
  DrawerHeader,
  DrawerTitle,
  DrawerTrigger,
} from "@/components/ui/drawer"
import { useThemeContext } from "@/contexts/theme.context"
import { useDocsContext } from "@/gittydocs/contexts/docs.context"
import { DocsNav } from "./docs-nav"
import { SearchDialog } from "./search-dialog"

export function DocsHeader() {
  const docs = useDocsContext()
  const { inferredTheme, toggleTheme } = useThemeContext()
  const [searchOpen, setSearchOpen] = createSignal(false)
  const [mobileMenuOpen, setMobileMenuOpen] = createSignal(false)

  // Handle keyboard shortcut
  const handleKeyDown = (e: KeyboardEvent) => {
    if ((e.metaKey || e.ctrlKey) && e.key === "k") {
      e.preventDefault()
      setSearchOpen(true)
    }
  }

  createEffect(() => {
    if (typeof window === "undefined") return
    window.addEventListener("keydown", handleKeyDown)
    onCleanup(() => window.removeEventListener("keydown", handleKeyDown))
  })

  return (
    <>
      <SiteNav
        wide
        menu={
          <Drawer side="left" open={mobileMenuOpen()} onOpenChange={setMobileMenuOpen}>
            <DrawerTrigger
              as={Button}
              variant="ghost"
              size="icon"
              class="-ml-2 md:hidden"
              aria-label="Open the docs menu"
            >
              <IconMenu class="icon" />
            </DrawerTrigger>
            <DrawerContent class="w-[280px] p-0">
              <DrawerHeader class="px-6 pt-5 pb-3">
                <DrawerTitle class="text-left text-base">Docs</DrawerTitle>
              </DrawerHeader>
              <div class="flex-1 overflow-auto pb-6">
                <DocsNav onNavigate={() => setMobileMenuOpen(false)} />
              </div>
            </DrawerContent>
          </Drawer>
        }
        search={
          <button
            type="button"
            class="mr-2 flex size-9 items-center justify-center gap-2 rounded-lg text-muted-foreground text-sm outline-none transition-colors hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring md:w-56 md:justify-start md:bg-muted md:px-3 md:hover:bg-accent"
            aria-label="Search the docs"
            onClick={() => setSearchOpen(true)}
          >
            <IconSearch class="icon" />
            <span class="hidden md:inline">Search</span>
            <kbd class="ml-auto hidden font-mono text-xs md:inline">⌘K</kbd>
          </button>
        }
      />

      <SearchDialog
        open={searchOpen()}
        onOpenChange={setSearchOpen}
        onToggleTheme={toggleTheme}
        themeLabel={inferredTheme() === "dark" ? "Switch to light" : "Switch to dark"}
        githubUrl={docs.config?.links?.github ?? GITHUB_URL}
      />
    </>
  )
}
