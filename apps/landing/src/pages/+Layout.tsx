import { IconMoon, IconSun } from "@/assets/icons"
import { MainSearch } from "@/components/main-search"
import { Button } from "@/components/ui/button"
import { SearchContextProvider } from "@/contexts/search.context"
import { ThemeContextProvider, themeInitScript, useThemeContext } from "@/contexts/theme.context"
import { getRoute } from "@/route-tree.gen"
import "@/styles/app.css"
import "@/styles/prose.css"
import { createSignal, type FlowProps } from "solid-js"
import { useMetadata } from "vike-metadata-solid"
import { usePageContext } from "vike-solid/usePageContext"
import { cn } from "@/utils/cn"
import getTitle from "@/utils/get-title"
import { isLinkActive } from "@/utils/is-link-active"
import { veliteRoute } from "@/velite-route.gen"

useMetadata.setGlobalDefaults({
  title: getTitle("EmailMaker"),
  description: "Develop and test email templates with hot reload and web interface.",
  otherJSX: () => (
    <>
      <script innerHTML={themeInitScript} />
    </>
  ),
})

function ThemeToggle() {
  const { inferredTheme, toggleTheme } = useThemeContext()

  return (
    <Button variant="secondary" size="icon" onClick={toggleTheme}>
      {inferredTheme() === "light" ? <IconSun class="h-5 w-5" /> : <IconMoon class="h-5 w-5" />}
    </Button>
  )
}

export default function RootLayout(props: FlowProps) {
  const pageContext = usePageContext()

  return (
    <SearchContextProvider>
      <ThemeContextProvider>
        <div class="min-h-screen bg-background">
          <nav class="sticky top-0 z-50 border-border border-b bg-background">
            <div class="container mx-auto flex items-center justify-between px-4 py-3">
              <div class="flex items-center space-x-6">
                <a href="/" class="font-bold text-lg text-primary">
                  emailmaker
                </a>
                <div class="hidden items-center space-x-6 md:flex">
                  <a
                    href={veliteRoute("/docs/overview/introduction")}
                    tabIndex="0"
                    class={cn(
                      "text-foreground transition-colors hover:text-primary",
                      isLinkActive(getRoute("/docs"), pageContext.urlPathname) && "text-blue-500"
                    )}
                  >
                    Docs
                  </a>
                  <a
                    href={getRoute("/templates")}
                    tabIndex="0"
                    class={cn(
                      "text-foreground transition-colors hover:text-primary",
                      isLinkActive(getRoute("/templates"), pageContext.urlPathname) &&
                        "text-blue-500"
                    )}
                  >
                    Templates
                  </a>
                </div>
              </div>
              <div class="flex items-center space-x-4">
                <MainSearch />
                <ThemeToggle />
              </div>
            </div>
          </nav>
          <div class="">{props.children}</div>
        </div>
      </ThemeContextProvider>
    </SearchContextProvider>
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
