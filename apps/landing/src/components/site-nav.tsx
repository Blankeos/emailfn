import { Show } from "solid-js"
import { usePageContext } from "vike-solid/usePageContext"
import { IconSendMail } from "@/assets/icons"
import IconMoon from "@/assets/icons/icon-moon"
import IconSun from "@/assets/icons/icon-sun"
import { Button } from "@/components/ui/button"
import { useThemeContext } from "@/contexts/theme.context"
import { cn } from "@/utils/cn"
import { stripBasePath, withBasePath } from "@/utils/base-path"


export function SiteNav() {
  const pageContext = usePageContext()
  const { inferredTheme, toggleTheme } = useThemeContext()

  const pathname = () => stripBasePath(pageContext.urlPathname || "/")

  const navLinkClass = (href: string) => {
    const active =
      href === "/templates"
        ? pathname() === "/templates" || pathname().startsWith("/templates/")
        : pathname() === href || pathname().startsWith(`${href}/`)
    return cn(
      "text-sm transition-colors hover:text-foreground",
      active ? "font-medium text-foreground" : "text-muted-foreground"
    )
  }

  return (
    <header class="sticky top-0 z-50 w-full border-b border-border/80 bg-background/95 backdrop-blur supports-[backdrop-filter]:bg-background/80">
      <div class="mx-auto flex h-14 max-w-6xl items-center justify-between gap-6 px-4 md:px-6">
        <a
          href={withBasePath("/")}
          class="flex items-center gap-2 font-semibold tracking-tight text-foreground transition-opacity hover:opacity-80"
        >
          <span class="flex size-8 items-center justify-center rounded-lg border border-border bg-muted text-foreground">
            <IconSendMail class="size-4" />
          </span>
          emailfn
        </a>

        <nav class="flex items-center gap-1 sm:gap-2">
          <a href={withBasePath("/templates")} class={navLinkClass("/templates")}>
            Templates
          </a>
          <a
            href={withBasePath("/overview/introduction")}
            class={cn(navLinkClass("/overview/introduction"), "hidden sm:inline-flex")}
          >
            Docs
          </a>
          <Button variant="ghost" size="icon" class="ml-1 h-9 w-9" onClick={toggleTheme}>
            <Show when={inferredTheme() === "dark"} fallback={<IconSun class="h-[1.15rem] w-[1.15rem]" />}>
              <IconMoon class="h-[1.15rem] w-[1.15rem]" />
            </Show>
            <span class="sr-only">Toggle theme</span>
          </Button>
        </nav>
      </div>
    </header>
  )
}