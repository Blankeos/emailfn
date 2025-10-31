import { Button } from "@/components/ui/button"
import { isLinkActive } from "@/utils/is-link-active"
import { veliteRoute } from "@/velite-route.gen"
import { createSignal, type FlowProps, For } from "solid-js"
import { usePageContext } from "vike-solid/usePageContext"

const sidebarItems = [
  {
    label: "Overview",
    items: [
      { href: veliteRoute("/docs/overview/introduction"), label: "Introduction" },
      { href: veliteRoute("/docs/overview/cli"), label: "CLI" },
    ],
  },
  {
    label: "Getting Started",
    items: [{ href: veliteRoute("/docs/getting-started/quickstart"), label: "Quickstart" }],
  },
]

export default function DocsLayout(props: FlowProps) {
  const [isMobileMenuOpen, setIsMobileMenuOpen] = createSignal(false)

  const pageContext = usePageContext()

  return (
    <div class="flex min-h-screen">
      {/* Mobile menu button */}
      {/*<div class="lg:hidden fixed top-4 left-4 z-50">
        <button
          onClick={() => setIsMobileMenuOpen(!isMobileMenuOpen())}
          class="p-2 bg-white dark:bg-gray-800 rounded-md shadow-md"
        >
          <IconMenu class="w-5 h-5" />
        </button>
      </div>*/}

      {/* Sidebar */}
      <aside
        class={`fixed inset-y-0 left-0 z-40 w-64 transform border-r bg-card p-6 transition-transform duration-300 ease-in-out lg:static ${
          isMobileMenuOpen() ? "translate-x-0" : "-translate-x-full lg:translate-x-0"
        }`}
      >
        <h2 class="mb-4 font-semibold text-foreground text-lg">Documentation</h2>
        <nav class="space-y-2">
          <For each={sidebarItems}>
            {(section) => (
              <div>
                <h3 class="mt-4 mb-2 px-4 font-bold text-foreground text-sm">{section.label}</h3>
                <div class="flex flex-col items-stretch text-muted-foreground">
                  <For each={section.items}>
                    {(item) => (
                      <Button
                        tabIndex="0"
                        as="a"
                        href={item.href}
                        variant={
                          isLinkActive(item.href, pageContext.urlPathname, 10) ? "default" : "ghost"
                        }
                        class="justify-start text-start"
                        onClick={(_) => setIsMobileMenuOpen(false)}
                      >
                        {item.label}
                      </Button>
                    )}
                  </For>
                </div>
              </div>
            )}
          </For>
        </nav>
      </aside>

      {/* Overlay for mobile */}
      {isMobileMenuOpen() && (
        <div
          class="fixed inset-0 z-30 bg-black bg-opacity-50 lg:hidden"
          onClick={() => setIsMobileMenuOpen(false)}
        />
      )}

      {/* Main content */}
      <main class="flex-1 p-8 lg:ml-0">{props.children}</main>
    </div>
  )
}
