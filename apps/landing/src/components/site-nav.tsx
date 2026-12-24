import { Mark } from "@emailfn/viewer/components/mark"
import type { JSX } from "solid-js"
import { usePageContext } from "vike-solid/usePageContext"
import { IconContrast, IconGithub } from "@/assets/icons"
import { Button, buttonVariants } from "@/components/ui/button"
import { useThemeContext } from "@/contexts/theme.context"
import { stripBasePath, withBasePath } from "@/utils/base-path"
import { cn } from "@/utils/cn"

export const GITHUB_URL = "https://github.com/Blankeos/emailfn"

/** The header of every page. The docs put their menu and search in it. */
export function SiteNav(props: { menu?: JSX.Element; search?: JSX.Element; wide?: boolean }) {
  const pageContext = usePageContext()
  const { toggleTheme } = useThemeContext()
  const isActive = (path: string) => {
    const current = stripBasePath(pageContext.urlPathname || "/")
    const isTemplates = current === "/templates" || current.startsWith("/templates/")
    return path === "/templates" ? isTemplates : !isTemplates && current !== "/"
  }

  const NavLink = (link: { href: string; root: string; children: string }) => (
    <a
      href={withBasePath(link.href)}
      aria-current={isActive(link.root) ? "true" : undefined}
      class="rounded-lg px-2.5 py-1.5 text-muted-foreground text-sm outline-none transition-colors hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring aria-[current]:text-foreground"
    >
      {link.children}
    </a>
  )

  return (
    <header class="sticky top-0 z-40 w-full bg-background">
      <div
        class={cn(
          "mx-auto flex h-14 items-center gap-1 px-4 md:px-6",
          !props.wide && "max-w-[78rem]"
        )}
      >
        {props.menu}
        <a
          href={withBasePath("/")}
          class="mr-auto flex items-center gap-2 rounded-lg font-semibold text-[15px] tracking-tight outline-none focus-visible:ring-2 focus-visible:ring-ring"
        >
          <Mark class="size-5" />
          emailfn
        </a>
        {props.search}
        <nav aria-label="Main" class="flex items-center">
          <NavLink href="/templates" root="/templates">
            Templates
          </NavLink>
          <NavLink href="/overview/introduction" root="/docs">
            Docs
          </NavLink>
        </nav>
        <a
          href={GITHUB_URL}
          target="_blank"
          rel="noopener noreferrer"
          aria-label="GitHub"
          title="GitHub"
          class={cn(buttonVariants({ variant: "ghost", size: "icon" }), "size-9")}
        >
          <IconGithub class="icon" />
        </a>
        <Button
          variant="ghost"
          size="icon"
          class="-mr-2 size-9"
          aria-label="Switch between light and dark"
          title="Light or dark"
          onClick={toggleTheme}
        >
          <IconContrast class="icon" />
        </Button>
      </div>
    </header>
  )
}
