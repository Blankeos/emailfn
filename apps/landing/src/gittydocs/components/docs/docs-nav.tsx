import { createMemo, For, onMount, Show } from "solid-js"
import { createStore } from "solid-js/store"
import { usePageContext } from "vike-solid/usePageContext"
import { isLanguageId, LanguageLogo } from "@/components/language-logo"
import {
  Accordion,
  AccordionContent,
  AccordionItem,
  AccordionTrigger,
} from "@/components/ui/accordion"
import { useDocsContext } from "@/gittydocs/contexts/docs.context"
import type { NavItem } from "@/gittydocs/lib/docs/config.gen"
import { stripBasePath, withBasePath } from "@/utils/base-path"
import { cn } from "@/utils/cn"

const NAV_LINK_CLASS =
  "flex h-9 w-full items-center rounded-lg px-3 text-muted-foreground text-sm outline-none transition-colors hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring md:h-8"
const NAV_LINK_ACTIVE_CLASS = "bg-muted font-medium text-foreground"

interface AccordionState {
  openAccordions: Record<string, boolean>
}

interface DocsNavProps {
  onNavigate?: () => void
}

export function DocsNav(props: DocsNavProps = {}) {
  const docs = useDocsContext()
  const pageContext = usePageContext()
  const pathname = () => stripBasePath(pageContext.urlParsed?.pathname || "/")
  const navItems = createMemo(() => removeLlmsItems(docs.nav))
  const llmsEnabled = () => docs.config?.llms?.enabled !== false

  const [accordionState, setAccordionState] = createStore<AccordionState>({
    openAccordions: {},
  })

  const toggleAccordion = (label: string) => {
    setAccordionState("openAccordions", label, (prev) => !prev)
  }

  onMount(() => {
    // Initialize accordions that contain the current active link
    const initialOpen: Record<string, boolean> = {}
    navItems().forEach((item) => {
      if (item.accordion && item.items) {
        const hasActiveChild = item.items.some(
          (child) => child.path && isActive(pathname(), child.path)
        )
        if (hasActiveChild) {
          initialOpen[item.label] = true
        }
      }
    })
    setAccordionState("openAccordions", initialOpen)
  })

  return (
    <div class="w-full px-3">
      <For each={navItems()}>
        {(item) => (
          <NavSection
            item={item}
            isOpen={accordionState.openAccordions[item.label] || false}
            onToggle={() => toggleAccordion(item.label)}
            onNavigate={props.onNavigate}
          />
        )}
      </For>
      <Show when={llmsEnabled()}>
        <div>
          <a
            href={withBasePath("/llms.txt")}
            data-vike="false"
            target="_blank"
            rel="noopener noreferrer"
            onClick={() => props.onNavigate?.()}
            class={cn(NAV_LINK_CLASS, isActive(pathname(), "/llms.txt") && NAV_LINK_ACTIVE_CLASS)}
          >
            llms.txt
          </a>
        </div>
      </Show>
    </div>
  )
}

interface NavSectionProps {
  item: NavItem
  isOpen: boolean
  onToggle: () => void
  onNavigate?: () => void
}

function NavSection(props: NavSectionProps) {
  const pageContext = usePageContext()
  const pathname = () => stripBasePath(pageContext.urlParsed?.pathname || "/")

  const hasAccordion = createMemo(() => props.item.accordion === true)

  const _isGroupActive = createMemo(() => {
    if (!props.item.items) return false
    return props.item.items.some((child) => child.path && isActive(pathname(), child.path))
  })

  const accordionValue = createMemo(() => {
    return props.isOpen ? [props.item.label] : []
  })

  return (
    <div class="mb-5">
      <Show
        when={props.item.items}
        fallback={
          <Show when={props.item.path}>
            {(path) => (
              <a
                href={withBasePath(path())}
                onClick={() => props.onNavigate?.()}
                class={cn(NAV_LINK_CLASS, isActive(pathname(), path()) && NAV_LINK_ACTIVE_CLASS)}
              >
                {props.item.label}
              </a>
            )}
          </Show>
        }
      >
        {(items) => (
          <Show
            when={hasAccordion()}
            fallback={
              <div>
                <h4 class="px-3 py-1.5 font-medium text-foreground text-sm">{props.item.label}</h4>
                <div>
                  <For each={items()}>
                    {(child) => (
                      <Show when={child.path}>
                        {(path) => (
                          <a
                            href={withBasePath(path())}
                            onClick={() => props.onNavigate?.()}
                            class={cn(
                              NAV_LINK_CLASS,
                              isActive(pathname(), path()) && NAV_LINK_ACTIVE_CLASS
                            )}
                          >
                            <NavLabel item={child} />
                          </a>
                        )}
                      </Show>
                    )}
                  </For>
                </div>
              </div>
            }
          >
            <Accordion
              value={accordionValue()}
              onChange={(value) => {
                const isExpanded = value.includes(props.item.label)
                if (isExpanded !== props.isOpen) {
                  props.onToggle()
                }
              }}
              multiple
              class="border-0"
            >
              <AccordionItem value={props.item.label} class="border-0">
                <AccordionTrigger class="px-3 py-1.5 font-medium text-foreground text-sm hover:no-underline [&[data-expanded]>svg]:rotate-180">
                  {props.item.label}
                </AccordionTrigger>
                <AccordionContent class="pb-0">
                  <div class="pt-1">
                    <For each={items()}>
                      {(child) => (
                        <Show when={child.path}>
                          {(path) => (
                            <a
                              href={withBasePath(path())}
                              onClick={() => props.onNavigate?.()}
                              class={cn(
                                NAV_LINK_CLASS,
                                isActive(pathname(), path()) && NAV_LINK_ACTIVE_CLASS
                              )}
                            >
                              <NavLabel item={child} />
                            </a>
                          )}
                        </Show>
                      )}
                    </For>
                  </div>
                </AccordionContent>
              </AccordionItem>
            </Accordion>
          </Show>
        )}
      </Show>
    </div>
  )
}

/** A page's label, with the logo when the page is about one language. */
function NavLabel(props: { item: NavItem }) {
  const language = () => {
    const id = props.item.path?.match(/^\/conventions\/([a-z]+)$/)?.[1]
    return id && isLanguageId(id) ? id : undefined
  }
  return (
    <>
      <Show when={language()}>
        {(id) => <LanguageLogo language={id()} class="mr-2.5 text-base" />}
      </Show>
      {props.item.label}
    </>
  )
}

function isActive(currentPath: string, navPath: string): boolean {
  const normalizedCurrent = normalizePath(currentPath)
  const normalizedNav = normalizePath(navPath)
  return normalizedCurrent === normalizedNav
}

function normalizePath(path: string): string {
  if (!path) return "/"
  if (path === "/") return "/"
  return path.endsWith("/") ? path.replace(/\/+$/, "") : path
}

function removeLlmsItems(items: NavItem[]): NavItem[] {
  return items
    .filter((item) => item.path !== "/llms.txt")
    .map((item) => {
      if (!item.items) return item
      const filteredItems = item.items.filter((child) => child.path !== "/llms.txt")
      return { ...item, items: filteredItems }
    })
    .filter((item) => !item.items || item.items.length > 0)
}
