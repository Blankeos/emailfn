import * as DropdownMenu from "@kobalte/core/dropdown-menu"
import { createEffect, createMemo, createSignal, For, onCleanup, onMount, Show } from "solid-js"
import { createStore } from "solid-js/store"
import { Dynamic } from "solid-js/web"
import { toast } from "solid-sonner"
import type { ViewerApi } from "../api"
import {
  IconAlertCircle,
  IconBook,
  IconCheck,
  IconCircleCheck,
  IconContrast,
  IconCopy,
  IconDownload,
  IconExternalLink,
  IconLink,
  IconLoading,
  IconMenu,
  IconMoon,
  IconMore,
  IconPhone,
  IconPlus,
  IconRefresh,
  IconSearch,
  IconSend,
  IconVariables,
  IconX,
} from "../assets/icons"
import { useThemeContext } from "../contexts/theme.context"
import type { FileNode, RenderResponse, ServerInfo } from "../types"
import { cn } from "../utils/cn"
import { debounce } from "../utils/debounce"
import { highlightHtml } from "../utils/highlight-html"
import { createMediaQuery } from "../utils/media-query"
import { Button, buttonClass, IconButton } from "./button"
import { FIELD_CLASS, LABEL_CLASS } from "./field"
import { Mark } from "./mark"
import { NewTemplateDialog } from "./new-template-dialog"
import { PopoverComp } from "./popover"
import { PreviewFrame } from "./preview-frame"
import {
  ROW_CLASS,
  SELECTED_ROW_CLASS,
  SimpleFileTree,
  useSimpleFileTree,
} from "./simple-file-tree"
import { VariableEditor } from "./variable-editor"

type PreviewMode = "desktop" | "mobile"
type ViewMode = "preview" | "html" | "text"
type ColorScheme = "light" | "dark"

const ADAPTER_LABELS: Record<string, string> = {
  ts: "TypeScript",
  rust: "Rust",
  python: "Python",
  go: "Go",
  ruby: "Ruby",
  dart: "Dart",
  java: "Java",
  csharp: "C#",
  php: "PHP",
  blood: "Blood",
}

const PREVIEW_MODE_STORAGE_KEY = "emailfn:preview-mode"
const EMAIL_SCHEME_STORAGE_KEY = "emailfn:email-color-scheme"
const VARIABLES_OPEN_STORAGE_KEY = "emailfn:variables-open"

/** Matches the media query, the `color-scheme` property and meta tag, and `light-dark()`. */
const DARK_STYLES = /color-scheme\b[^;{}>]*\bdark\b|light-dark\(/i

function formatBytes(bytes: number) {
  if (bytes < 1024) return `${bytes} B`
  return `${(bytes / 1024).toFixed(1)} kB`
}

function readStoredChoice<T extends string>(key: string, choices: [T, ...T[]]): T {
  try {
    const raw = window.localStorage.getItem(key)
    return choices.find((choice) => choice === raw) ?? choices[0]
  } catch {
    // localStorage can be unavailable in private/locked-down contexts.
    return choices[0]
  }
}

function storeChoice(key: string, value: string) {
  try {
    window.localStorage.setItem(key, value)
  } catch {
    // ignore
  }
}

function keyFromPath(path: string) {
  return path.replace(/^\/+/, "")
}

function pathFromKey(key: string) {
  const clean = key.trim().replace(/^\/+/, "")
  return clean ? `/${clean}` : ""
}

function flattenFiles(nodes: FileNode[], out: FileNode[] = []): FileNode[] {
  for (const node of nodes) {
    if (node.type === "file") out.push(node)
    else if (node.children) flattenFiles(node.children, out)
  }
  return out
}

function dirOf(path: string) {
  const key = keyFromPath(path)
  const index = key.lastIndexOf("/")
  return index === -1 ? "" : key.slice(0, index)
}

function isEditableTarget(target: EventTarget | null) {
  if (!(target instanceof HTMLElement)) return false
  const tag = target.tagName
  return tag === "INPUT" || tag === "TEXTAREA" || tag === "SELECT" || target.isContentEditable
}

async function copyText(text: string) {
  try {
    await navigator.clipboard.writeText(text)
    return true
  } catch {
    const textarea = document.createElement("textarea")
    textarea.value = text
    textarea.setAttribute("readonly", "")
    textarea.style.position = "fixed"
    textarea.style.opacity = "0"
    document.body.appendChild(textarea)
    textarea.select()
    let ok = false
    try {
      ok = document.execCommand("copy")
    } catch {
      ok = false
    }
    textarea.remove()
    return ok
  }
}

interface ViewerProps {
  api: ViewerApi
  /**
   * The viewer as part of another page. It fills its container and leaves the page alone: no search,
   * keyboard shortcuts, address, title, scrolling, or saved preferences.
   */
  embedded?: boolean
  /** Template to start with. The address wins when the viewer has the page to itself. */
  initialTemplate?: string
  /** Every time the preview renders, with the values it used. */
  onRender?: (template: string, params: Record<string, unknown>) => void
}

export function Viewer(props: ViewerProps) {
  const { embedded, initialTemplate } = props
  const initialTemplateParam =
    (embedded ? null : new URLSearchParams(window.location.search).get("template")) ??
    initialTemplate

  /** The first choice is the default. */
  function readPreference<T extends string>(key: string, choices: [T, ...T[]]): T {
    return embedded ? choices[0] : readStoredChoice(key, choices)
  }
  function savePreference(key: string, value: string) {
    if (!embedded) storeChoice(key, value)
  }

  const [selectedPath, setSelectedPath] = createSignal<string | null>(null)
  const [pendingSelectPath, setPendingSelectPath] = createSignal<string | null>(null)
  const [reloadKey, setReloadKey] = createSignal(0)
  const [viewMode, setViewMode] = createSignal<ViewMode>("preview")
  const [previewMode, setPreviewMode] = createSignal<PreviewMode>(
    readPreference(PREVIEW_MODE_STORAGE_KEY, ["desktop", "mobile"])
  )
  const [emailScheme, setEmailScheme] = createSignal<ColorScheme>(
    readPreference(EMAIL_SCHEME_STORAGE_KEY, ["light", "dark"])
  )
  const [previewHtml, setPreviewHtml] = createSignal<string | null>(null)
  /** What the template's `subject` and `text` exports gave. Only meaningful next to the HTML. */
  const [previewParts, setPreviewParts] = createSignal<RenderResponse>({})
  const [previewError, setPreviewError] = createSignal<string | null>(null)
  const [isPreviewLoading, setIsPreviewLoading] = createSignal(false)
  const [params, setParams] = createSignal<Record<string, unknown>>({})
  const [paramsReadyForTemplate, setParamsReadyForTemplate] = createSignal<string | null>(null)
  const [showSidebar, setShowSidebar] = createSignal(false)
  const isMobileView = createMediaQuery("(max-width: 767px)")
  const isWide = createMediaQuery("(min-width: 1024px)")
  const [variablesOpen, setVariablesOpen] = createSignal(
    readPreference(VARIABLES_OPEN_STORAGE_KEY, ["true", "false"]) === "true"
  )
  const [searchQuery, setSearchQuery] = createSignal("")
  const [serverInfo, setServerInfo] = createSignal<ServerInfo | null>(null)
  const [showNewTemplate, setShowNewTemplate] = createSignal(false)
  const [copied, setCopied] = createSignal(false)
  const [statusMessage, setStatusMessage] = createSignal("")
  const [isConnected, setIsConnected] = createSignal(true)
  let previewRequestId = 0
  let hasAutoSelected = false
  let searchInputRef: HTMLInputElement | undefined
  let copiedTimer: ReturnType<typeof setTimeout> | null = null
  let sidebarRef: HTMLElement | undefined
  let sidebarScrollRef: HTMLDivElement | undefined
  let sidebarCloseRef: HTMLButtonElement | undefined
  let menuButtonRef: HTMLButtonElement | undefined
  let lastFocusedBeforeDrawer: HTMLElement | null = null
  let drawerWasOpen = false
  let focusNewTemplateAfterCreate = false

  const { fileStructure, expandedFolders, loadingPaths, ...fileTreeProps } = useSimpleFileTree({
    query: {
      queryInputPath: "/",
      queryFn: () => props.api.templates(),
      enabled: true,
    },
  })

  const allFiles = createMemo(() => flattenFiles(fileStructure.children ?? []))
  const activeNode = createMemo(
    () => allFiles().find((node) => node.path === selectedPath()) ?? null
  )
  const selectedKey = () => {
    const path = selectedPath()
    return path ? keyFromPath(path) : null
  }
  const searchResults = createMemo(() => {
    const q = searchQuery().trim().toLowerCase()
    if (!q) return []
    return allFiles().filter(
      (file) =>
        file.name.toLowerCase().includes(q) || keyFromPath(file.path).toLowerCase().includes(q)
    )
  })
  const isLoadingTemplates = () => fileTreeProps.queryData.loading
  const hasDarkStyles = createMemo(() => DARK_STYLES.test(previewHtml() ?? ""))
  const shownScheme = () => (hasDarkStyles() ? emailScheme() : "light")
  const parts = () => (previewHtml() === null ? {} : previewParts())
  /** What the HTML and Text views show, copy and download. */
  const source = () => (viewMode() === "text" ? (parts().text ?? null) : previewHtml())
  const sourceError = () =>
    previewError() ?? (viewMode() === "text" ? (parts().errors?.text ?? null) : null)
  const sourceLines = createMemo(() => (source() ?? "").split("\n"))
  const sourceBytes = createMemo(() => new TextEncoder().encode(source() ?? "").length)
  const canCreate = () => !!props.api.create && serverInfo()?.canCreateTemplates === true
  const supportsText = () => ["ts", "blood"].includes(serverInfo()?.adapter ?? "")

  function updatePreviewMode(next: PreviewMode) {
    setPreviewMode(next)
    savePreference(PREVIEW_MODE_STORAGE_KEY, next)
  }

  function updateEmailScheme(next: ColorScheme) {
    setEmailScheme(next)
    savePreference(EMAIL_SCHEME_STORAGE_KEY, next)
  }

  function toggleVariables(open: boolean) {
    setVariablesOpen(open)
    savePreference(VARIABLES_OPEN_STORAGE_KEY, String(open))
  }

  function updateTemplateUrl(path: string | null) {
    if (embedded) return
    const url = new URL(window.location.href)
    if (path) url.searchParams.set("template", keyFromPath(path))
    else url.searchParams.delete("template")
    window.history.replaceState(null, "", url)
  }

  function applySelection(node: FileNode, options: { updateUrl?: boolean } = {}) {
    if (selectedPath() === node.path) {
      if (isMobileView()) setShowSidebar(false)
      return
    }

    previewRequestId++
    setSelectedPath(node.path)
    setParams({})
    setParamsReadyForTemplate(null)
    setPreviewHtml(null)
    setPreviewError(null)
    setIsPreviewLoading(false)
    fileTreeProps.setSelectedNode(node)

    // Reveal nested templates by expanding their parent folders in the sidebar tree.
    const segments = keyFromPath(node.path).split("/")
    if (segments.length > 1) {
      const ancestors = segments
        .slice(0, -1)
        .map((_, index) => `/${segments.slice(0, index + 1).join("/")}`)
      fileTreeProps.setExpandedFolders((previous) => new Set([...previous, ...ancestors]))
    }

    setEditedSubject(null)
    setEmailStreamParts([])
    if (options.updateUrl !== false) updateTemplateUrl(node.path)
    if (isMobileView()) setShowSidebar(false)
    else if (!embedded) requestAnimationFrame(() => scrollSidebarRowIntoView(node.path))
  }

  // Auto-select the template from the URL, or the first template in the tree. Also keeps the
  // selection valid when the file tree changes on disk.
  createEffect(() => {
    const files = allFiles()

    if (files.length === 0) {
      if (selectedPath()) {
        previewRequestId++
        setSelectedPath(null)
        fileTreeProps.setSelectedNode(null)
        setParams({})
        setParamsReadyForTemplate(null)
        setPreviewHtml(null)
        setPreviewError(null)
        setIsPreviewLoading(false)
        updateTemplateUrl(null)
      }
      return
    }

    const current = selectedPath()
    if (current && files.some((file) => file.path === current)) return

    const rootFiles = (fileStructure.children ?? []).filter((node) => node.type === "file")
    const fallback =
      rootFiles.find((file) => file.name === "welcome") ??
      rootFiles[0] ??
      files.find((file) => file.name === "welcome") ??
      files[0]

    if (!hasAutoSelected) {
      hasAutoSelected = true
      const fromUrl = initialTemplateParam ? pathFromKey(initialTemplateParam) : ""
      const preferred = files.find((file) => file.path === fromUrl) ?? fallback
      if (preferred) applySelection(preferred)
      return
    }

    if (fallback) applySelection(fallback)
  })

  const isMobileDrawerOpen = () => isMobileView() && showSidebar()

  function sidebarRows() {
    if (!sidebarScrollRef) return []
    return Array.from(sidebarScrollRef.querySelectorAll<HTMLElement>("[data-sidebar-row]"))
  }

  function sidebarRowFor(path: string | null) {
    if (!sidebarScrollRef || !path) return null
    return sidebarScrollRef.querySelector<HTMLElement>(
      `[data-sidebar-row][data-sidebar-path="${CSS.escape(path)}"]`
    )
  }

  function focusSidebarRow(path: string | null) {
    const row = sidebarRowFor(path)
    if (!row) return false
    row.focus()
    row.scrollIntoView({ block: "nearest" })
    return true
  }

  function scrollSidebarRowIntoView(path: string) {
    sidebarRowFor(path)?.scrollIntoView({ block: "nearest" })
  }

  function moveSidebarFocus(from: EventTarget | null, direction: 1 | -1 | "first" | "last") {
    const rows = sidebarRows()
    if (rows.length === 0) return false
    const current = from instanceof Element ? from.closest<HTMLElement>("[data-sidebar-row]") : null
    const currentIndex = current ? rows.indexOf(current) : -1
    let nextIndex: number
    if (direction === "first") nextIndex = 0
    else if (direction === "last") nextIndex = rows.length - 1
    else if (currentIndex === -1) nextIndex = direction === 1 ? 0 : rows.length - 1
    else nextIndex = Math.min(rows.length - 1, Math.max(0, currentIndex + direction))
    const next = rows[nextIndex]
    next?.focus()
    next?.scrollIntoView({ block: "nearest" })
    return true
  }

  function handleSidebarKeyDown(e: KeyboardEvent) {
    if (e.key === "Tab" && isMobileDrawerOpen() && sidebarRef) {
      const focusables = Array.from(
        sidebarRef.querySelectorAll<HTMLElement>(
          'a[href], button:not([disabled]), input:not([disabled]), [tabindex]:not([tabindex="-1"])'
        )
      ).filter((el) => el.getClientRects().length > 0)
      if (focusables.length === 0) return
      const first = focusables[0]
      const last = focusables[focusables.length - 1]
      const active = document.activeElement
      if (e.shiftKey && (active === first || !sidebarRef.contains(active))) {
        e.preventDefault()
        last.focus()
      } else if (!e.shiftKey && active === last) {
        e.preventDefault()
        first.focus()
      }
    }
  }

  function handleSidebarScrollKeyDown(e: KeyboardEvent) {
    if (e.metaKey || e.ctrlKey || e.altKey) return
    const direction =
      e.key === "ArrowDown"
        ? 1
        : e.key === "ArrowUp"
          ? -1
          : e.key === "Home"
            ? "first"
            : e.key === "End"
              ? "last"
              : null
    if (direction === null) return
    if (moveSidebarFocus(e.target, direction)) e.preventDefault()
  }

  function selectSearchResult(file: FileNode) {
    handleTemplateSelect(file)
    setSearchQuery("")
    if (isMobileView()) return
    queueMicrotask(() => {
      if (!focusSidebarRow(file.path)) {
        requestAnimationFrame(() => focusSidebarRow(file.path))
      }
    })
  }

  createEffect(() => {
    if (!isMobileView()) setShowSidebar(false)
  })

  // Move focus into the mobile drawer when it opens and hand it back to the trigger when it closes.
  createEffect(() => {
    const mobile = isMobileView()
    const open = showSidebar()
    if (mobile && open) {
      if (!drawerWasOpen) {
        const active = document.activeElement
        lastFocusedBeforeDrawer =
          active instanceof HTMLElement && active !== document.body ? active : null
      }
      drawerWasOpen = true
      requestAnimationFrame(() => {
        if (isMobileView() && showSidebar() && !sidebarRef?.contains(document.activeElement)) {
          sidebarCloseRef?.focus()
        }
      })
      return
    }
    if (drawerWasOpen) {
      drawerWasOpen = false
      const previous =
        lastFocusedBeforeDrawer?.isConnected && lastFocusedBeforeDrawer.getClientRects().length > 0
          ? lastFocusedBeforeDrawer
          : menuButtonRef
      lastFocusedBeforeDrawer = null
      requestAnimationFrame(() => previous?.focus())
    }
  })

  // After creating a template, select it as soon as the refreshed tree contains it.
  createEffect(() => {
    const pending = pendingSelectPath()
    if (!pending) return
    const node = allFiles().find((file) => file.path === pending)
    if (!node) return
    setPendingSelectPath(null)
    applySelection(node)
  })

  createEffect(() => {
    if (embedded) return
    const node = activeNode()
    document.title = node ? `${node.name} · emailfn` : "emailfn"
  })

  /** Every template here is JavaScript, so new ones are too. Same rule as the server's. */
  const isJavaScript = createMemo(() => {
    const extensions = new Set(allFiles().map((file) => file.extension))
    return (
      serverInfo()?.adapter === "ts" &&
      extensions.size > 0 &&
      [...extensions].every((extension) => extension === ".js" || extension === ".mjs")
    )
  })
  const newFileExtension = () => (isJavaScript() ? ".js" : (serverInfo()?.extensions[0] ?? ".ts"))

  const debouncedFetchPreview = debounce(fetchPreview, 60)

  createEffect(() => {
    reloadKey()
    const path = selectedPath()
    const ready = paramsReadyForTemplate()
    const currentParams = params()

    if (!path || ready !== keyFromPath(path)) {
      setIsPreviewLoading(false)
      return
    }

    const requestId = ++previewRequestId
    setIsPreviewLoading(true)
    debouncedFetchPreview(keyFromPath(path), currentParams, requestId).catch((error) => {
      if (requestId !== previewRequestId) return
      setIsPreviewLoading(false)
      setPreviewError(error instanceof Error ? error.message : String(error))
      setPreviewHtml(null)
    })
    onCleanup(() => debouncedFetchPreview.cancel())
  })

  function announcePreviewStatus(message: string) {
    // Clear first so repeated outcomes ("Preview updated") are still announced.
    setStatusMessage("")
    requestAnimationFrame(() => setStatusMessage(message))
  }

  async function fetchPreview(
    template: string,
    currentParams: Record<string, unknown>,
    requestId: number
  ) {
    if (requestId !== previewRequestId) return

    try {
      const result = await props.api.render(template, currentParams)
      if (requestId !== previewRequestId) return
      setPreviewParts(result)
      setPreviewHtml(result.html)
      setPreviewError(null)
      props.onRender?.(template, currentParams)
      announcePreviewStatus("Preview updated")
    } catch (error) {
      if (requestId !== previewRequestId) return
      setPreviewError(error instanceof Error ? error.message : String(error))
      setPreviewHtml(null)
      announcePreviewStatus("Preview failed to render")
    } finally {
      if (requestId === previewRequestId) setIsPreviewLoading(false)
    }
  }

  function handleTemplateSelect(fileNode: FileNode) {
    if (fileNode.type !== "file") return
    if (selectedPath() === fileNode.path) {
      if (isMobileView()) setShowSidebar(false)
      return
    }
    applySelection(fileNode)
  }

  function handleParamsChange(nextParams: Record<string, unknown>, templateName: string) {
    const path = selectedPath()
    if (!path || keyFromPath(path) !== templateName) return
    setParams(nextParams)
    setParamsReadyForTemplate(templateName)
  }

  function refreshPreview() {
    // Refetch templates too, in case a new file was added but the HMR socket missed it.
    setReloadKey((k) => k + 1)
    void refreshTemplates()
  }

  async function refreshTemplates() {
    const focusedPath =
      document.activeElement instanceof HTMLElement &&
      document.activeElement.matches("[data-sidebar-row]")
        ? document.activeElement.getAttribute("data-sidebar-path")
        : null
    try {
      await fileTreeProps.refetch()
    } catch {
      // Keep the previous tree if a refresh fails; the next save will try again.
      return
    }
    // Refreshing rebuilds the tree rows, which drops focus to <body>. Put it back on the same row.
    if (focusedPath) {
      requestAnimationFrame(() => {
        if (!document.activeElement?.closest("[data-sidebar-row]")) focusSidebarRow(focusedPath)
      })
    }
  }

  async function handleTemplateCreated(templateKey: string) {
    setSearchQuery("")
    setViewMode("preview")
    focusNewTemplateAfterCreate = true
    await refreshTemplates()
    const created = allFiles().find((file) => file.path === pathFromKey(templateKey))
    toast.success(`Created ${templateKey}${created?.extension ?? ""}`)
    setPendingSelectPath(pathFromKey(templateKey))
  }

  // Wait for the dialog's own close (and its focus restoration) before moving focus to the new row.
  function handleNewTemplateDialogClosed() {
    if (!focusNewTemplateAfterCreate) return
    focusNewTemplateAfterCreate = false
    if (isMobileView()) return
    requestAnimationFrame(() => focusSidebarRow(selectedPath()))
  }

  onMount(() => {
    props.api
      .info()
      .then(setServerInfo)
      .catch(() => {})

    const unsubscribe = props.api.subscribe?.({
      onReload: refreshPreview,
      onConnection: (connected) => {
        // The server restarted, so anything may have changed while we were away.
        if (connected && !isConnected()) refreshPreview()
        setIsConnected(connected)
      },
    })

    const onKeyDown = (e: KeyboardEvent) => {
      if (document.querySelector("dialog[open]")) return
      const key = e.key.toLowerCase()
      const isShortcut = (e.metaKey || e.ctrlKey) && key === "k"
      const isSlash = e.key === "/" && !e.metaKey && !e.ctrlKey && !e.altKey

      if (e.key === "Escape" && isMobileView() && showSidebar() && !isEditableTarget(e.target)) {
        setShowSidebar(false)
        return
      }

      const isRefreshKey =
        key === "r" &&
        !e.metaKey &&
        !e.ctrlKey &&
        !e.altKey &&
        !isEditableTarget(e.target) &&
        !(e.target instanceof Element && e.target.closest('[role="dialog"]'))
      if (isRefreshKey) {
        e.preventDefault()
        refreshPreview()
        return
      }

      if (isShortcut || (isSlash && !isEditableTarget(e.target))) {
        e.preventDefault()
        if (isMobileView()) {
          setShowSidebar(true)
          requestAnimationFrame(() => {
            searchInputRef?.focus()
            searchInputRef?.select()
          })
        } else {
          searchInputRef?.focus()
          searchInputRef?.select()
        }
      }
    }
    if (!embedded) window.addEventListener("keydown", onKeyDown)

    const onPopState = () => {
      const key = new URLSearchParams(window.location.search).get("template")
      if (!key) return
      const node = allFiles().find((file) => file.path === pathFromKey(key))
      if (node) applySelection(node, { updateUrl: false })
    }
    if (!embedded) window.addEventListener("popstate", onPopState)

    onCleanup(() => {
      unsubscribe?.()
      if (copiedTimer) clearTimeout(copiedTimer)
      window.removeEventListener("keydown", onKeyDown)
      window.removeEventListener("popstate", onPopState)
    })
  })

  const { toggleTheme, inferredTheme } = useThemeContext()

  const [recipientEmail, setRecipientEmail] = createSignal("")
  /** Null until someone types one, so it follows the template's own subject. */
  const [editedSubject, setEditedSubject] = createSignal<string | null>(null)
  const emailSubject = () =>
    editedSubject() ?? parts().subject ?? `Test email: ${activeNode()?.name ?? ""}`
  const [isSendingEmail, setIsSendingEmail] = createSignal(false)
  const [emailStreamParts, setEmailStreamParts] = createStore<
    { type: string; text: string; url?: string }[]
  >([])

  async function sendTestEmail() {
    const template = selectedKey()
    const sendTest = props.api.sendTest
    if (!sendTest) return
    if (!template) {
      toast.error("Select a template first")
      return
    }

    setIsSendingEmail(true)
    setEmailStreamParts([{ type: "info", text: "Creating an Ethereal inbox…" }])

    try {
      const data = await sendTest({
        template,
        to: recipientEmail(),
        subject: emailSubject(),
        params: params(),
      })

      setEmailStreamParts([
        { type: "success", text: `Sent · ${data.messageId}` },
        ...(data.previewUrl
          ? [{ type: "url", text: "Preview in browser", url: data.previewUrl }]
          : [{ type: "info", text: "Ethereal did not return a preview URL." }]),
      ])
      toast.success("Test email sent")
    } catch (e) {
      const message = e instanceof Error ? e.message : String(e)
      setEmailStreamParts([{ type: "error", text: message }])
      toast.error(message)
    } finally {
      setIsSendingEmail(false)
    }
  }

  const sourceLabel = () => (viewMode() === "text" ? "plain text" : "HTML")

  async function copySource() {
    const content = source()
    if (content === null) return
    const label = sourceLabel()
    const ok = await copyText(content)
    if (!ok) {
      toast.error(`Could not copy ${label}`)
      return
    }
    setCopied(true)
    toast.success(`Copied ${label}`)
    if (copiedTimer) clearTimeout(copiedTimer)
    copiedTimer = setTimeout(() => setCopied(false), 1600)
  }

  async function copyTemplateLink() {
    const key = selectedKey()
    if (!key) return
    const url = new URL(window.location.href)
    url.searchParams.set("template", key)
    const ok = await copyText(url.toString())
    if (!ok) {
      toast.error("Could not copy link")
      return
    }
    toast.success("Copied link")
  }

  function downloadSource() {
    const content = source()
    if (content === null) return
    const [type, extension] = viewMode() === "text" ? ["text/plain", "txt"] : ["text/html", "html"]
    const blob = new Blob([content], { type: `${type};charset=utf-8` })
    const url = URL.createObjectURL(blob)
    const link = document.createElement("a")
    link.href = url
    const baseName = (selectedKey() ?? activeNode()?.name ?? "email").replace(/[\\/]+/g, "-")
    link.download = `${baseName}.${extension}`
    document.body.appendChild(link)
    link.click()
    link.remove()
    setTimeout(() => URL.revokeObjectURL(url), 0)
    toast.success(`Downloaded ${link.download}`)
  }

  const closeMobileSidebar = () => setShowSidebar(false)

  const isSourceView = () => viewMode() !== "preview"
  const viewModes = (): [ViewMode, string][] => [
    ["preview", "Preview"],
    ["html", "HTML"],
    ...(supportsText() ? ([["text", "Text"]] as [ViewMode, string][]) : []),
  ]

  return (
    <div
      class={cn(
        "relative flex overflow-hidden bg-background text-foreground",
        embedded ? "h-full" : "h-dvh"
      )}
    >
      <output class="sr-only" aria-live="polite" aria-atomic="true">
        {statusMessage()}
      </output>
      <Show when={isMobileDrawerOpen()}>
        <button
          type="button"
          tabIndex={-1}
          class="absolute inset-0 z-40 bg-black/40"
          aria-label="Close templates"
          onClick={closeMobileSidebar}
        />
      </Show>

      {/* biome-ignore lint/a11y/useAriaPropsSupportedByRole: the aside becomes a modal dialog while the mobile drawer is open. */}
      <aside
        ref={sidebarRef}
        id="templates-sidebar"
        aria-label="Templates"
        role={isMobileDrawerOpen() ? "dialog" : undefined}
        aria-modal={isMobileDrawerOpen() ? true : undefined}
        onKeyDown={handleSidebarKeyDown}
        class={cn(
          "flex shrink-0 flex-col bg-background",
          !isMobileView() && "w-58",
          isMobileView() &&
            (showSidebar() ? "absolute inset-y-0 left-0 z-50 w-72 shadow-popover" : "hidden")
        )}
      >
        <div class="flex h-16 shrink-0 items-center gap-2 pr-2 pl-5">
          <Mark class="size-5" />
          <span class="flex-1 font-semibold text-[15px] tracking-tight">emailfn</span>
          <IconButton
            ref={sidebarCloseRef}
            class="md:hidden"
            label="Close templates"
            onClick={closeMobileSidebar}
          >
            <IconX class="icon" />
          </IconButton>
        </div>

        <Show when={!embedded}>
          <div class="flex shrink-0 items-center gap-1 px-3">
            <div class="relative min-w-0 flex-1">
              <IconSearch class="icon -translate-y-1/2 pointer-events-none absolute top-1/2 left-2.5 text-muted-foreground" />
              <input
                ref={searchInputRef}
                type="search"
                aria-label="Search templates"
                aria-keyshortcuts="/"
                placeholder="Search"
                value={searchQuery()}
                onInput={(e) => setSearchQuery(e.currentTarget.value)}
                onKeyDown={(e) => {
                  if (e.key === "Escape") {
                    e.preventDefault()
                    e.stopPropagation()
                    if (searchQuery()) {
                      setSearchQuery("")
                    } else if (isMobileView()) {
                      closeMobileSidebar()
                    } else if (!focusSidebarRow(selectedPath())) {
                      e.currentTarget.blur()
                    }
                    return
                  }
                  if (e.key === "ArrowDown") {
                    if (moveSidebarFocus(null, "first")) e.preventDefault()
                    return
                  }
                  if (e.key === "Enter") {
                    const results = searchResults()
                    if (results.length === 0) return
                    e.preventDefault()
                    const target =
                      results.find((file) => file.path === selectedPath()) ?? results[0]
                    selectSearchResult(target)
                  }
                }}
                class={cn(
                  FIELD_CLASS,
                  "peer pr-8 pl-8.5 md:h-8 [&::-webkit-search-cancel-button]:appearance-none"
                )}
              />
              <Show when={!searchQuery()}>
                <kbd class="-translate-y-1/2 pointer-events-none absolute top-1/2 right-3 hidden font-mono text-muted-foreground text-xs peer-focus:hidden md:block">
                  /
                </kbd>
              </Show>
              <Show when={searchQuery()}>
                <button
                  type="button"
                  class="-translate-y-1/2 absolute top-1/2 right-0 flex size-10 items-center justify-center rounded-lg text-muted-foreground outline-none hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring md:size-8"
                  aria-label="Clear search"
                  onClick={() => {
                    setSearchQuery("")
                    searchInputRef?.focus()
                  }}
                >
                  <IconX class="icon" />
                </button>
              </Show>
            </div>
            <Show when={canCreate()}>
              <IconButton label="New template" onClick={() => setShowNewTemplate(true)}>
                <IconPlus class="icon" />
              </IconButton>
            </Show>
          </div>
        </Show>

        {/* biome-ignore lint/a11y/noStaticElementInteractions: arrow keys move focus between the native row buttons. */}
        <div
          ref={sidebarScrollRef}
          class="min-h-0 flex-1 overflow-y-auto px-3 py-3"
          onKeyDown={handleSidebarScrollKeyDown}
        >
          <Show when={!isLoadingTemplates()} fallback={<SidebarLoading />}>
            <Show
              when={allFiles().length > 0}
              fallback={<SidebarEmpty extension={newFileExtension()} />}
            >
              <Show
                when={!searchQuery().trim()}
                fallback={
                  <For
                    each={searchResults()}
                    fallback={
                      <p class="px-2 py-1.5 text-[13px] text-muted-foreground">
                        Nothing matches “{searchQuery().trim()}”.
                      </p>
                    }
                  >
                    {(file) => (
                      <button
                        type="button"
                        data-sidebar-row="true"
                        data-sidebar-path={file.path}
                        title={file.path}
                        aria-current={selectedPath() === file.path ? "true" : undefined}
                        class={cn(
                          ROW_CLASS,
                          "gap-2 pl-2.5",
                          selectedPath() === file.path && SELECTED_ROW_CLASS
                        )}
                        onClick={() => selectSearchResult(file)}
                      >
                        <span class="truncate">{file.name}</span>
                        <span class="ml-auto min-w-0 shrink-[2] truncate font-normal text-muted-foreground text-xs">
                          {dirOf(file.path)}
                        </span>
                      </button>
                    )}
                  </For>
                }
              >
                <SimpleFileTree
                  initialNode={fileStructure}
                  expandedFolders={expandedFolders}
                  loadingPaths={loadingPaths}
                  onFolderOrFileSelect={handleTemplateSelect}
                  displayFiles={true}
                  showRoot={false}
                  {...fileTreeProps}
                />
              </Show>
            </Show>
          </Show>
        </div>

        <Show when={!embedded}>
          <div class="flex h-12 shrink-0 items-center px-5">
            <output class="flex min-w-0 flex-1 items-center gap-2 text-muted-foreground text-xs">
              <Show when={serverInfo()}>
                {(info) => (
                  <>
                    <span
                      class={cn(
                        "size-1.5 shrink-0 rounded-full",
                        isConnected() ? "bg-success" : "animate-pulse bg-warning"
                      )}
                      aria-hidden="true"
                    />
                    <span class="truncate">
                      {isConnected()
                        ? isJavaScript()
                          ? "JavaScript"
                          : (ADAPTER_LABELS[info().adapter] ?? info().adapter)
                        : "Reconnecting…"}
                    </span>
                  </>
                )}
              </Show>
            </output>
          </div>
        </Show>
      </aside>

      <div class="flex min-w-0 flex-1 flex-col" inert={isMobileDrawerOpen() ? true : undefined}>
        <header class="flex shrink-0 flex-wrap items-center gap-x-1 px-2 pt-2 pb-3 md:h-16 md:flex-nowrap md:py-0 md:pr-4 md:pl-2">
          <IconButton
            ref={menuButtonRef}
            class="mr-auto md:hidden"
            label="Open templates"
            aria-controls="templates-sidebar"
            aria-expanded={isMobileDrawerOpen()}
            onClick={() => setShowSidebar(true)}
          >
            <IconMenu class="icon" />
          </IconButton>

          <div class="order-last min-w-0 basis-full px-2 pt-1.5 md:order-none md:flex-1 md:basis-0 md:pt-0 md:pl-1">
            <Show when={activeNode()}>
              {(node) => (
                <>
                  <Dynamic
                    component={embedded ? "p" : "h1"}
                    class="truncate font-medium text-[15px] leading-5 tracking-[-0.01em]"
                  >
                    <Show
                      when={!parts().errors?.subject}
                      fallback={
                        <span class="text-destructive" title={parts().errors?.subject}>
                          Subject failed: {parts().errors?.subject}
                        </span>
                      }
                    >
                      <Show when={parts().subject !== undefined} fallback={node().name}>
                        <span class="sr-only">Subject: </span>
                        <span title={parts().subject}>{parts().subject || "(empty subject)"}</span>
                      </Show>
                    </Show>
                  </Dynamic>
                  <p class="flex items-center gap-2 text-muted-foreground text-xs leading-4.5">
                    <span class="min-w-0 truncate font-mono text-[11.5px]">
                      {selectedKey()}
                      {node().extension}
                    </span>
                    <Show when={isSourceView() && source() !== null && !sourceError()}>
                      <span class="hidden shrink-0 sm:inline">
                        {sourceLines().length} lines, {formatBytes(sourceBytes())}
                      </span>
                    </Show>
                    <Show when={isPreviewLoading()}>
                      <span class="animate-late">
                        <IconLoading class="icon size-3!" />
                      </span>
                    </Show>
                  </p>
                </>
              )}
            </Show>
          </div>

          <Show when={activeNode()}>
            <fieldset class="m-0 flex min-w-0 gap-0.5" aria-label="View">
              <For each={viewModes()}>
                {([mode, label]) => (
                  <Button
                    variant="ghost"
                    class="px-2.5 aria-pressed:font-medium"
                    aria-pressed={viewMode() === mode}
                    onClick={() => setViewMode(mode)}
                  >
                    {/* The hidden copy holds the width of the bold label. */}
                    <span class="grid *:[grid-area:1/1]">
                      <span class="invisible font-medium" aria-hidden="true">
                        {label}
                      </span>
                      <span>{label}</span>
                    </span>
                  </Button>
                )}
              </For>
            </fieldset>
          </Show>

          <div class="ml-1 flex items-center gap-0.5 md:ml-3">
            {/* Off in the source views rather than gone, so the bar never moves. */}
            <Show when={activeNode()}>
              <IconButton
                class="hidden md:inline-flex"
                label="Phone width"
                aria-pressed={previewMode() === "mobile"}
                disabled={isSourceView()}
                onClick={() => updatePreviewMode(previewMode() === "mobile" ? "desktop" : "mobile")}
              >
                <IconPhone class="icon" />
              </IconButton>
              <IconButton
                label={
                  previewHtml() !== null && !hasDarkStyles()
                    ? "This email has no dark styles"
                    : "Dark email"
                }
                aria-pressed={shownScheme() === "dark"}
                disabled={isSourceView() || !hasDarkStyles()}
                onClick={() => updateEmailScheme(emailScheme() === "dark" ? "light" : "dark")}
              >
                <IconMoon class="icon" />
              </IconButton>
            </Show>
            <Show when={activeNode() && isWide()}>
              <IconButton
                label="Variables"
                aria-pressed={variablesOpen()}
                onClick={() => toggleVariables(!variablesOpen())}
              >
                <IconVariables class="icon" />
              </IconButton>
            </Show>
            <Show when={!embedded}>
              <MoreMenu
                hasTemplate={!!activeNode()}
                isDark={inferredTheme() === "dark"}
                onRefresh={refreshPreview}
                onCopyLink={copyTemplateLink}
                onToggleTheme={toggleTheme}
              />
            </Show>
          </div>

          <Show when={props.api.sendTest}>
            <PopoverComp
              triggerClass={buttonClass({ class: "ml-1 w-10 px-0 sm:w-auto sm:px-3.5 md:ml-2" })}
              disabled={!activeNode()}
              triggerProps={{ "aria-label": "Send test" }}
              contentProps={{ class: "w-[min(20rem,calc(100vw-1rem))] p-4" }}
              content={
                <form
                  class="space-y-4"
                  onSubmit={(e) => {
                    e.preventDefault()
                    if (!isSendingEmail()) void sendTestEmail()
                  }}
                >
                  <div>
                    <h2 class="font-medium text-sm">Send a test</h2>
                    <p class="mt-0.5 text-[13px] text-muted-foreground">
                      Goes to a temporary Ethereal inbox.
                    </p>
                  </div>
                  <div class="space-y-1.5">
                    <label for="test-to" class={LABEL_CLASS}>
                      To
                    </label>
                    <input
                      id="test-to"
                      type="email"
                      placeholder="preview@example.com"
                      class={FIELD_CLASS}
                      value={recipientEmail()}
                      onInput={(e) => setRecipientEmail(e.currentTarget.value)}
                    />
                  </div>
                  <div class="space-y-1.5">
                    <label for="test-subject" class={LABEL_CLASS}>
                      Subject
                    </label>
                    <input
                      id="test-subject"
                      type="text"
                      class={FIELD_CLASS}
                      value={emailSubject()}
                      onInput={(e) => setEditedSubject(e.currentTarget.value)}
                    />
                  </div>
                  <Button
                    type="submit"
                    class="w-full"
                    loading={isSendingEmail()}
                    disabled={isSendingEmail()}
                  >
                    {isSendingEmail() ? "Sending…" : "Send"}
                  </Button>
                  <Show when={emailStreamParts.length > 0}>
                    <div class="space-y-1.5 text-[13px]" aria-live="polite">
                      <For each={emailStreamParts}>{(part) => <SendStatus {...part} />}</For>
                    </div>
                  </Show>
                </form>
              }
            >
              <IconSend class="icon sm:hidden" />
              <span class="hidden sm:inline">Send test</span>
            </PopoverComp>
          </Show>
        </header>

        <main class="flex min-h-0 flex-1 flex-col lg:flex-row lg:gap-3 lg:pr-0">
          <div
            class={cn(
              // Keeps the shadow of the sheet off the variables below it.
              "flex min-h-0 min-w-0 flex-1 justify-center px-2 [clip-path:inset(-2rem_-2rem_0)] md:pl-0",
              isWide() && variablesOpen() ? "lg:pr-0" : "md:pr-4"
            )}
          >
            <Show
              when={activeNode()}
              fallback={
                <Show when={!isLoadingTemplates()}>
                  <div class="flex max-w-xs flex-col items-center justify-center gap-4 pb-16 text-center">
                    <div class="space-y-1">
                      <p class="font-medium text-[15px]">Create your first template</p>
                      <p class="text-[13px] text-muted-foreground leading-relaxed">
                        It's one function that returns HTML.
                      </p>
                    </div>
                    <Show when={canCreate()}>
                      <Button onClick={() => setShowNewTemplate(true)}>New template</Button>
                    </Show>
                  </div>
                </Show>
              }
            >
              {/* The email is a sheet of paper that runs off the bottom of the window. */}
              <div
                class={cn(
                  "relative flex w-full flex-col overflow-hidden bg-card shadow-sheet",
                  previewMode() === "mobile" && !isSourceView()
                    ? "max-w-[390px] rounded-t-[28px]"
                    : "rounded-t-2xl"
                )}
              >
                <Show
                  when={!sourceError()}
                  fallback={<RenderError message={sourceError()!} onRetry={refreshPreview} />}
                >
                  <Show when={previewHtml()}>
                    {(html) => (
                      <Show
                        when={isSourceView()}
                        fallback={
                          <PreviewFrame
                            html={html()}
                            templateKey={selectedKey()}
                            title="Email preview"
                            colorScheme={shownScheme()}
                          />
                        }
                      >
                        <Show when={source() !== null} fallback={<NoPlainText />}>
                          <div class="absolute top-2.5 right-2.5 z-10 flex gap-0.5 rounded-xl bg-card p-0.5">
                            <IconButton label={`Copy ${sourceLabel()}`} onClick={copySource}>
                              <Show when={copied()} fallback={<IconCopy class="icon" />}>
                                <IconCheck class="icon text-success" />
                              </Show>
                            </IconButton>
                            <IconButton
                              label={`Download ${sourceLabel()}`}
                              onClick={downloadSource}
                            >
                              <IconDownload class="icon" />
                            </IconButton>
                          </div>
                          <Source text={source()!} isHtml={viewMode() === "html"} />
                        </Show>
                      </Show>
                    )}
                  </Show>
                </Show>
              </div>
            </Show>
          </div>

          <Show when={isLoadingTemplates() || allFiles().length > 0}>
            <VariableEditor
              templateName={selectedKey()}
              adapter={serverInfo()?.adapter}
              extension={activeNode()?.extension}
              refreshKey={reloadKey()}
              loadSchema={props.api.params}
              isWide={isWide()}
              isOpen={variablesOpen()}
              onOpenChange={toggleVariables}
              onParamsChange={handleParamsChange}
            />
          </Show>
        </main>
      </div>

      <Show when={props.api.create}>
        {(create) => (
          <NewTemplateDialog
            open={showNewTemplate()}
            starters={serverInfo()?.starters ?? []}
            extension={newFileExtension()}
            extensions={serverInfo()?.extensions ?? []}
            create={create()}
            onClose={() => setShowNewTemplate(false)}
            onAfterClose={handleNewTemplateDialogClosed}
            onCreated={handleTemplateCreated}
          />
        )}
      </Show>
    </div>
  )
}

function MoreMenu(props: {
  hasTemplate: boolean
  isDark: boolean
  onRefresh: () => void
  onCopyLink: () => void
  onToggleTheme: () => void
}) {
  const itemClass =
    "flex h-10 cursor-pointer items-center gap-2.5 rounded-lg px-2.5 text-[13px] outline-none data-[disabled]:opacity-45 data-[highlighted]:bg-muted md:h-8"
  return (
    <DropdownMenu.Root gutter={8} placement="bottom-end">
      <DropdownMenu.Trigger
        class={buttonClass({ variant: "ghost", size: "icon" })}
        aria-label="More"
        title="More"
      >
        <IconMore class="icon" />
      </DropdownMenu.Trigger>
      <DropdownMenu.Portal>
        <DropdownMenu.Content class="z-50 w-44 rounded-xl bg-popover p-1 text-foreground shadow-popover outline-none data-[expanded]:animate-pop">
          <DropdownMenu.Item
            class={itemClass}
            disabled={!props.hasTemplate}
            onSelect={props.onRefresh}
          >
            <IconRefresh class="icon text-muted-foreground" />
            Refresh
            <kbd class="ml-auto font-mono text-muted-foreground text-xs">R</kbd>
          </DropdownMenu.Item>
          <DropdownMenu.Item
            class={itemClass}
            disabled={!props.hasTemplate}
            onSelect={props.onCopyLink}
          >
            <IconLink class="icon text-muted-foreground" />
            Copy link
          </DropdownMenu.Item>
          <DropdownMenu.Item class={itemClass} onSelect={props.onToggleTheme}>
            <IconContrast class="icon text-muted-foreground" />
            {props.isDark ? "Light viewer" : "Dark viewer"}
          </DropdownMenu.Item>
          <DropdownMenu.Item
            as="a"
            class={itemClass}
            href="https://github.com/Blankeos/emailfn#readme"
            target="_blank"
            rel="noopener noreferrer"
          >
            <IconBook class="icon text-muted-foreground" />
            Docs
          </DropdownMenu.Item>
        </DropdownMenu.Content>
      </DropdownMenu.Portal>
    </DropdownMenu.Root>
  )
}

function SendStatus(props: { type: string; text: string; url?: string }) {
  return (
    <p class="flex gap-2">
      <Show when={props.type === "success"}>
        <IconCircleCheck class="icon mt-0.5 text-success" />
      </Show>
      <Show when={props.type === "error"}>
        <IconAlertCircle class="icon mt-0.5 text-destructive" />
      </Show>
      <Show
        when={props.url}
        fallback={
          <span
            class={cn(
              "min-w-0 break-words",
              props.type === "info" && "text-muted-foreground",
              props.type === "error" && "text-destructive"
            )}
          >
            {props.text}
          </span>
        }
      >
        <IconExternalLink class="icon mt-0.5 text-muted-foreground" />
        <a
          href={props.url}
          target="_blank"
          rel="noopener noreferrer"
          class="font-medium underline underline-offset-3 hover:opacity-80"
        >
          {props.text}
        </a>
      </Show>
    </p>
  )
}

function Source(props: { text: string; isHtml: boolean }) {
  return (
    <div class="min-h-0 flex-1 overflow-auto py-5 font-mono text-xs leading-5">
      <Show
        when={props.isHtml}
        fallback={
          // Wraps like a mail app does.
          <pre class="max-w-[80ch] whitespace-pre-wrap break-words pr-24 pl-6">{props.text}</pre>
        }
      >
        <div class="flex min-w-max">
          <pre
            aria-hidden="true"
            class="sticky left-0 shrink-0 select-none bg-card pr-4 pl-5 text-right text-muted-foreground/70"
          >
            {props.text
              .split("\n")
              .map((_, index) => index + 1)
              .join("\n")}
          </pre>
          {/* `highlightHtml` escapes the source. */}
          <pre class="pr-24" innerHTML={highlightHtml(props.text)} />
        </div>
      </Show>
    </div>
  )
}

function NoPlainText() {
  return (
    <div class="m-auto space-y-1 p-6 text-center">
      <p class="font-medium text-[15px]">No plain-text version</p>
      <p class="text-[13px] text-muted-foreground leading-relaxed">
        Export a <code class="font-mono text-foreground text-xs">text</code> function next to the
        template to add one.
      </p>
    </div>
  )
}

function SidebarLoading() {
  return (
    <output class="block animate-late space-y-3 px-2 py-2">
      <span class="sr-only">Loading templates</span>
      <div class="h-3.5 w-4/5 animate-pulse rounded bg-accent" />
      <div class="h-3.5 w-3/5 animate-pulse rounded bg-accent" />
      <div class="h-3.5 w-2/3 animate-pulse rounded bg-accent" />
    </output>
  )
}

function SidebarEmpty(props: { extension: string }) {
  return (
    <p class="px-2 py-1.5 text-[13px] text-muted-foreground">
      No <code class="font-mono text-xs">{props.extension}</code> templates yet.
    </p>
  )
}

function RenderError(props: { message: string; onRetry: () => void }) {
  return (
    <div class="min-h-0 flex-1 overflow-auto p-6 md:p-8" role="alert">
      <h2 class="font-medium text-[15px]">This template didn't render</h2>
      <p class="mt-0.5 text-[13px] text-muted-foreground">Save a fix and it reloads.</p>
      <pre class="mt-5 whitespace-pre-wrap break-words font-mono text-destructive text-xs leading-5">
        {props.message}
      </pre>
      <Button variant="soft" class="mt-6" onClick={props.onRetry}>
        Try again
      </Button>
    </div>
  )
}
