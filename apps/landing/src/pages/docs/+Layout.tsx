import { IconMenu } from "@/assets/icons"
import { Button } from "@/components/ui/button"
import { veliteRoute } from "@/velite-route.gen"
import { createSignal, For, type FlowProps } from "solid-js"

const sidebarItems = [
  {
    label: "Overview",
    items: [
      { href: veliteRoute("/docs/overview/introduction"), label: "Introduction" },
      { href: veliteRoute("/docs/overview/cli"), label: "CLI" },
    ]
  },
  {
    label: "Getting Started",
    items: [
      { href: veliteRoute("/docs/getting-started/quickstart"), label: "Quickstart" },
    ]
  },
]

export default function DocsLayout(props: FlowProps) {
  const [isMobileMenuOpen, setIsMobileMenuOpen] = createSignal(false)

  return (
    <div class="flex min-h-screen bg-gray-50 dark:bg-gray-900">
      {/* Mobile menu button */}
      <div class="lg:hidden fixed top-4 left-4 z-50">
        <button
          onClick={() => setIsMobileMenuOpen(!isMobileMenuOpen())}
          class="p-2 bg-white dark:bg-gray-800 rounded-md shadow-md"
        >
          <IconMenu class="w-5 h-5" />
        </button>
      </div>

      {/* Sidebar */}
      <aside
        class={`fixed lg:static inset-y-0 left-0 z-40 w-64 bg-white dark:bg-gray-800 border-r border-gray-200 dark:border-gray-700 p-6 transform transition-transform duration-300 ease-in-out ${
          isMobileMenuOpen() ? "translate-x-0" : "-translate-x-full lg:translate-x-0"
        }`}
      >
        <h2 class="text-lg font-semibold mb-4 text-gray-900 dark:text-gray-100">Documentation</h2>
        <nav class="space-y-2">
          <For each={sidebarItems}>
            {(section) => (
              <div>
                <h3 class="text-sm font-medium text-gray-900 dark:text-gray-100 mt-4 mb-2">
                  {section.label}
                </h3>
                <div class="flex flex-col items-stretch">
                  <For each={section.items}>
                    {(item) => (
                      <Button
                        as="a"
                        href={item.href}
                        variant="ghost"
                        class="text-start justify-start"
                        onClick={_ => setIsMobileMenuOpen(false)}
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
          class="fixed inset-0 bg-black bg-opacity-50 z-30 lg:hidden"
          onClick={() => setIsMobileMenuOpen(false)}
        />
      )}

      {/* Main content */}
      <main class="flex-1 p-8 lg:ml-0">{props.children}</main>
    </div>
  )
}
