import { createEffect, createMemo, createSignal, For, onCleanup, onMount, Show } from "solid-js"
import { createStore } from "solid-js/store"
import { Toaster, toast } from "solid-sonner"
import {
  IconAlertCircle,
  IconAlertTriangle,
  IconBook,
  IconCheck,
  IconCircleCheck,
  IconCode,
  IconCopy,
  IconDeviceLaptop,
  IconDeviceMobile,
  IconDownload,
  IconExternalLink,
  IconEye,
  IconFileTextSpark,
  IconInfoCircle,
  IconLoading,
  IconMoon,
  IconPlus,
  IconRefresh,
  IconSearch,
  IconSendMail,
  IconSun,
  IconText,
  IconXSmall,
} from "../assets/icons"
import { Button, buttonVariants } from "../components/button"
import { NewTemplateDialog } from "../components/new-template-dialog"
import { PopoverComp } from "../components/popover"
import { PreviewFrame } from "../components/preview-frame"
import { SimpleFileTree, useSimpleFileTree } from "../components/simple-file-tree"
import { VariableEditor } from "../components/variable-editor"
import { useThemeContext } from "../contexts/theme.context"
import type { FileNode, RenderResponse, ServerInfo } from "../types"
import { debounce } from "../utils/debounce"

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
}

const PREVIEW_MODE_STORAGE_KEY = "emailfn:preview-mode"
const EMAIL_SCHEME_STORAGE_KEY = "emailfn:email-color-scheme"

/** Matches the media query, the `color-scheme` property and meta tag, and `light-dark()`. */
const DARK_STYLES = /color-scheme\b[^;{}>]*\bdark\b|light-dark\(/i

/** Selected segments are tinted, which leaves Send as the only solid button in the header. */
function segmentClass(isActive: boolean) {
  return isActive
    ? "bg-accent text-foreground"
    : "text-muted-foreground hover:bg-transparent hover:text-foreground"
}

function formatBytes(bytes: number) {
  if (bytes < 1024) return `${bytes} B`
  return `${(bytes / 1024).toFixed(1)} kB`
}

/** The first choice is the default. */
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

export default function Home() {
  const initialTemplateParam =
    typeof window !== "undefined"
      ? new URLSearchParams(window.location.search).get("template")
      : null

  const [selectedPath, setSelectedPath] = createSignal<string | null>(null)
  const [pendingSelectPath, setPendingSelectPath] = createSignal<string | null>(null)
  const [reloadKey, setReloadKey] = createSignal(0)
  const [viewMode, setViewMode] = createSignal<ViewMode>("preview")
  const [previewMode, setPreviewMode] = createSignal<PreviewMode>(
    readStoredChoice(PREVIEW_MODE_STORAGE_KEY, ["desktop", "mobile"])
  )
  const [emailScheme, setEmailScheme] = createSignal<ColorScheme>(
    readStoredChoice(EMAIL_SCHEME_STORAGE_KEY, ["light", "dark"])
  )
  const [previewHtml, setPreviewHtml] = createSignal<string | null>(null)
  /** What the template's `subject` and `text` exports gave. Only meaningful next to the HTML. */
  const [previewParts, setPreviewParts] = createSignal<RenderResponse>({})
  const [previewError, setPreviewError] = createSignal<string | null>(null)
  const [isPreviewLoading, setIsPreviewLoading] = createSignal(false)
  const [params, setParams] = createSignal<Record<string, unknown>>({})
  const [paramsReadyForTemplate, setParamsReadyForTemplate] = createSignal<string | null>(null)
  const [showSidebar, setShowSidebar] = createSignal(false)
  const [isMobileView, setIsMobileView] = createSignal(false)
  const [searchQuery, setSearchQuery] = createSignal("")
  const [serverInfo, setServerInfo] = createSignal<ServerInfo | null>(null)
  const [showNewTemplate, setShowNewTemplate] = createSignal(false)
  const [copied, setCopied] = createSignal(false)
  const [linkCopied, setLinkCopied] = createSignal(false)
  const [statusMessage, setStatusMessage] = createSignal("")
  const [isConnected, setIsConnected] = createSignal(true)
  let previewRequestId = 0
  let hasAutoSelected = false
  let searchInputRef: HTMLInputElement | undefined
  let copiedTimer: ReturnType<typeof setTimeout> | null = null
  let linkCopiedTimer: ReturnType<typeof setTimeout> | null = null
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
      queryFn: async (_queryInputPath: string) => {
        const res = await fetch("/api/templates")
        if (!res.ok) throw new Error("Could not load templates")
        return (await res.json()) as FileNode[]
      },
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
  const supportsText = () => serverInfo()?.adapter === "ts"

  function updatePreviewMode(next: PreviewMode) {
    setPreviewMode(next)
    storeChoice(PREVIEW_MODE_STORAGE_KEY, next)
  }

  function updateEmailScheme(next: ColorScheme) {
    setEmailScheme(next)
    storeChoice(EMAIL_SCHEME_STORAGE_KEY, next)
  }

  function updateTemplateUrl(path: string | null) {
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
    else requestAnimationFrame(() => scrollSidebarRowIntoView(node.path))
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
    const node = activeNode()
    document.title = node ? `${node.name} · emailfn` : "emailfn"
  })

  const fileExtension = () => serverInfo()?.extensions[0] ?? ".ts"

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
      const res = await fetch("/api/render", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ template, params: currentParams }),
      })
      const data = (await res.json().catch(() => null)) as RenderResponse | null
      if (requestId !== previewRequestId) return

      if (!res.ok || data?.error || typeof data?.html !== "string") {
        setPreviewError(data?.error || `Render failed (${res.status})`)
        setPreviewHtml(null)
        announcePreviewStatus("Preview failed to render")
      } else {
        setPreviewParts(data)
        setPreviewHtml(data.html)
        setPreviewError(null)
        announcePreviewStatus("Preview updated")
      }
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
    toast.success(`Created ${templateKey}${fileExtension()}`)
    setSearchQuery("")
    setViewMode("preview")
    focusNewTemplateAfterCreate = true
    await refreshTemplates()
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
    const mq = window.matchMedia("(max-width: 767px)")
    const updateMobile = () => {
      setIsMobileView(mq.matches)
      if (!mq.matches) setShowSidebar(false)
    }
    updateMobile()
    mq.addEventListener("change", updateMobile)

    fetch("/api/info")
      .then((res) => (res.ok ? res.json() : null))
      .then((info: ServerInfo | null) => {
        if (info) setServerInfo(info)
      })
      .catch(() => {})

    let disposed = false
    let socket: WebSocket | null = null
    let reconnectTimer: ReturnType<typeof setTimeout> | null = null

    const connect = () => {
      if (disposed) return
      const protocol = window.location.protocol === "https:" ? "wss:" : "ws:"
      socket = new WebSocket(`${protocol}//${window.location.host}`)
      socket.onmessage = (msg) => {
        if (msg.data !== "reload") return
        refreshPreview()
      }
      socket.onopen = () => {
        // The server restarted, so anything may have changed while we were away.
        if (!isConnected()) refreshPreview()
        setIsConnected(true)
      }
      socket.onclose = () => {
        if (disposed) return
        setIsConnected(false)
        reconnectTimer = setTimeout(connect, 1200)
      }
      socket.onerror = () => {
        socket?.close()
      }
    }
    connect()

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
    window.addEventListener("keydown", onKeyDown)

    const onPopState = () => {
      const key = new URLSearchParams(window.location.search).get("template")
      if (!key) return
      const node = allFiles().find((file) => file.path === pathFromKey(key))
      if (node) applySelection(node, { updateUrl: false })
    }
    window.addEventListener("popstate", onPopState)

    onCleanup(() => {
      disposed = true
      if (reconnectTimer) clearTimeout(reconnectTimer)
      if (copiedTimer) clearTimeout(copiedTimer)
      if (linkCopiedTimer) clearTimeout(linkCopiedTimer)
      socket?.close()
      mq.removeEventListener("change", updateMobile)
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
    if (!template) {
      toast.error("Select a template first")
      return
    }

    setIsSendingEmail(true)
    setEmailStreamParts([{ type: "info", text: "Creating an Ethereal inbox and rendering…" }])

    try {
      const res = await fetch("/api/send-test", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          template,
          to: recipientEmail(),
          subject: emailSubject(),
          params: params(),
        }),
      })
      const data = await res.json().catch(() => null)

      if (!res.ok || data?.error) {
        throw new Error(data?.error || "Failed to send test email")
      }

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
      toast.error("Could not copy template link")
      return
    }
    setLinkCopied(true)
    toast.success("Copied template link")
    if (linkCopiedTimer) clearTimeout(linkCopiedTimer)
    linkCopiedTimer = setTimeout(() => setLinkCopied(false), 1600)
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

  return (
    <div class="flex h-screen bg-background text-foreground">
      <output class="sr-only" aria-live="polite" aria-atomic="true">
        {statusMessage()}
      </output>
      <Toaster
        position="bottom-right"
        toastOptions={{
          duration: 3000,
        }}
      />
      <Show when={isMobileView() && showSidebar()}>
        <button
          type="button"
          tabIndex={-1}
          class="fixed inset-0 z-40 bg-black/50 md:hidden"
          aria-label="Close templates sidebar"
          onClick={closeMobileSidebar}
        />
      </Show>

      {/* biome-ignore lint/a11y/useAriaPropsSupportedByRole: the aside becomes a modal dialog while the mobile drawer is open. */}
      <aside
        ref={sidebarRef}
        id="templates-sidebar"
        aria-label="Templates sidebar"
        role={isMobileDrawerOpen() ? "dialog" : undefined}
        aria-modal={isMobileDrawerOpen() ? true : undefined}
        onKeyDown={handleSidebarKeyDown}
        class={`flex shrink-0 flex-col border-sidebar-border border-r bg-sidebar ${
          isMobileView()
            ? showSidebar()
              ? "fixed top-0 left-0 z-50 h-full w-72 shadow-2xl"
              : "hidden"
            : "relative w-60"
        }`}
      >
        <div class="flex h-14 shrink-0 items-center gap-2.5 border-sidebar-border border-b px-4">
          <span class="flex size-8 items-center justify-center rounded-lg bg-foreground text-background">
            <IconFileTextSpark class="size-4" />
          </span>
          <div class="min-w-0 flex-1">
            <p class="truncate font-semibold text-sidebar-foreground text-sm tracking-tight">
              emailfn
            </p>
            <p class="text-[11px] text-muted-foreground">Local email preview</p>
          </div>
          <button
            ref={sidebarCloseRef}
            type="button"
            class="flex size-10 items-center justify-center rounded-md text-muted-foreground hover:bg-sidebar-accent hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring md:hidden"
            aria-label="Close templates sidebar"
            onClick={closeMobileSidebar}
          >
            <IconXSmall class="size-4" />
          </button>
        </div>

        <div class="shrink-0 space-y-2 px-3 pt-3 pb-2">
          <div class="relative">
            <IconSearch class="-translate-y-1/2 pointer-events-none absolute top-1/2 left-2.5 size-3.5 text-muted-foreground" />
            <input
              ref={searchInputRef}
              type="search"
              aria-label="Search templates"
              placeholder="Search templates…"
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
                  const target = results.find((file) => file.path === selectedPath()) ?? results[0]
                  selectSearchResult(target)
                }
              }}
              class="h-10 w-full rounded-md border border-input bg-background pr-9 pl-8 text-xs outline-none placeholder:text-muted-foreground focus-visible:border-ring focus-visible:ring-1 focus-visible:ring-ring md:h-8 md:pr-8 [&::-webkit-search-cancel-button]:appearance-none"
            />
            <Show
              when={searchQuery()}
              fallback={
                <kbd class="-translate-y-1/2 pointer-events-none absolute top-1/2 right-2 hidden rounded border border-border bg-muted px-1.5 py-0.5 font-mono text-[10px] text-muted-foreground md:inline">
                  /
                </kbd>
              }
            >
              <button
                type="button"
                class="-translate-y-1/2 absolute top-1/2 right-1.5 flex size-7 items-center justify-center rounded text-muted-foreground hover:bg-accent hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring md:size-5"
                aria-label="Clear search"
                onClick={() => setSearchQuery("")}
              >
                <IconXSmall class="size-3" />
              </button>
            </Show>
          </div>
          <Show when={serverInfo()?.canCreateTemplates}>
            <Button
              variant="outline"
              size="sm"
              class="h-10 w-full justify-center gap-1.5 border-dashed bg-transparent text-muted-foreground text-xs shadow-none hover:text-foreground md:h-8"
              onClick={() => setShowNewTemplate(true)}
            >
              <IconPlus class="size-3.5" />
              New template
            </Button>
          </Show>
        </div>

        <div class="flex min-h-0 flex-1 flex-col">
          <div class="flex shrink-0 items-center justify-between px-3 pt-1 pb-1.5">
            <p class="px-1 font-medium text-[10px] text-muted-foreground uppercase tracking-[0.08em]">
              {searchQuery().trim() ? "Results" : "Templates"}
            </p>
            <Show when={!isLoadingTemplates()}>
              <span class="px-1 font-mono text-[10px] text-muted-foreground">
                {searchQuery().trim() ? searchResults().length : allFiles().length}
              </span>
            </Show>
          </div>

          {/* biome-ignore lint/a11y/noStaticElementInteractions: arrow keys move focus between the native row buttons. */}
          <div
            ref={sidebarScrollRef}
            class="min-h-0 flex-1 overflow-y-auto px-2 pb-3"
            onKeyDown={handleSidebarScrollKeyDown}
          >
            <Show when={!isLoadingTemplates()} fallback={<SidebarLoading />}>
              <Show
                when={allFiles().length > 0}
                fallback={<SidebarEmpty extension={fileExtension()} />}
              >
                <Show
                  when={!searchQuery().trim()}
                  fallback={
                    <Show
                      when={searchResults().length > 0}
                      fallback={
                        <p class="px-2 py-6 text-center text-muted-foreground text-xs">
                          No templates match “{searchQuery().trim()}”.
                        </p>
                      }
                    >
                      <div class="space-y-0.5">
                        <For each={searchResults()}>
                          {(file) => (
                            <button
                              type="button"
                              data-sidebar-row="true"
                              data-sidebar-path={file.path}
                              title={file.path}
                              aria-current={selectedPath() === file.path ? "true" : undefined}
                              class={`flex w-full items-center gap-2 rounded-md px-2 py-2.5 text-left transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring md:py-1.5 ${
                                selectedPath() === file.path
                                  ? "bg-foreground text-background"
                                  : "text-sidebar-foreground hover:bg-sidebar-accent"
                              }`}
                              onClick={() => selectSearchResult(file)}
                            >
                              <IconFileTextSpark class="size-3.5 shrink-0 opacity-70" />
                              <span class="min-w-0 flex-1">
                                <span class="block truncate font-medium text-xs">{file.name}</span>
                                <Show when={dirOf(file.path)}>
                                  <span
                                    class={`block truncate font-mono text-[10px] ${
                                      selectedPath() === file.path
                                        ? "text-background/70"
                                        : "text-muted-foreground"
                                    }`}
                                  >
                                    {dirOf(file.path)}/
                                  </span>
                                </Show>
                              </span>
                            </button>
                          )}
                        </For>
                      </div>
                    </Show>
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
        </div>

        <div class="flex shrink-0 flex-col gap-0.5 border-sidebar-border border-t p-2.5">
          <Show when={serverInfo()}>
            <output class="mb-1 flex items-center gap-2 px-2 py-1 text-[11px] text-muted-foreground">
              <span
                class={`size-1.5 shrink-0 rounded-full ${isConnected() ? "bg-success" : "animate-pulse bg-warning"}`}
                aria-hidden="true"
              />
              <span class="truncate">
                {isConnected()
                  ? `${ADAPTER_LABELS[serverInfo()!.adapter] ?? serverInfo()!.adapter} · Live`
                  : "Server stopped. Reconnecting…"}
              </span>
            </output>
          </Show>
          <Button
            size="sm"
            variant="ghost"
            class="h-10 w-full justify-start gap-2 px-2 text-muted-foreground hover:text-foreground md:h-8"
            onClick={toggleTheme}
          >
            <Show when={inferredTheme() === "light"}>
              <IconMoon class="size-4 shrink-0 opacity-70" />
              Dark viewer
            </Show>
            <Show when={inferredTheme() === "dark"}>
              <IconSun class="size-4 shrink-0 opacity-70" />
              Light viewer
            </Show>
          </Button>
          <Button
            size="sm"
            variant="ghost"
            class="h-10 w-full justify-start gap-2 px-2 text-muted-foreground hover:text-foreground md:h-8"
            as="a"
            href="https://github.com/Blankeos/emailfn#readme"
            target="_blank"
            rel="noopener noreferrer"
          >
            <IconBook class="size-4 shrink-0 opacity-70" />
            Docs
            <IconExternalLink class="ml-auto size-3.5 shrink-0 opacity-50" />
          </Button>
        </div>
      </aside>

      <div class="flex min-w-0 flex-1 flex-col" inert={isMobileDrawerOpen() ? true : undefined}>
        <header class="flex h-14 shrink-0 items-center justify-between gap-3 border-border border-b bg-card/80 px-3 backdrop-blur-sm md:px-4">
          <div class="flex min-w-0 flex-1 items-center gap-2">
            <Button
              ref={(el: HTMLButtonElement) => {
                menuButtonRef = el
              }}
              variant="ghost"
              size="xs"
              class="h-10 w-10 shrink-0 px-0 md:hidden"
              aria-label="Open templates sidebar"
              aria-controls="templates-sidebar"
              aria-expanded={isMobileDrawerOpen()}
              onClick={() => setShowSidebar(true)}
            >
              <svg
                xmlns="http://www.w3.org/2000/svg"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                stroke-width="2"
                stroke-linecap="round"
                class="size-5"
                aria-hidden="true"
              >
                <path d="M4 6h16M4 12h16M4 18h16" />
              </svg>
            </Button>

            <Show
              when={activeNode()}
              fallback={<span class="text-muted-foreground text-xs">No template selected</span>}
            >
              <div class="flex min-w-0 items-center gap-2">
                <IconFileTextSpark class="hidden size-3.5 shrink-0 text-muted-foreground sm:block" />
                <span
                  class="min-w-0 truncate font-mono text-foreground text-xs"
                  title={selectedKey() ?? undefined}
                >
                  <Show when={dirOf(selectedPath() ?? "")}>
                    <span class="text-muted-foreground">{dirOf(selectedPath() ?? "")}/</span>
                  </Show>
                  <span class="font-medium">{activeNode()!.name}</span>
                </span>
                <button
                  type="button"
                  class="hidden size-8 shrink-0 items-center justify-center rounded-md text-muted-foreground transition-colors hover:bg-accent hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring md:inline-flex"
                  aria-label={`Copy link to ${selectedKey()}`}
                  title="Copy link to template"
                  onClick={copyTemplateLink}
                >
                  <Show when={linkCopied()} fallback={<IconCopy class="size-3.5" />}>
                    <IconCheck class="size-3.5 text-success" />
                  </Show>
                </button>
                <Show when={isPreviewLoading()}>
                  <span
                    class="inline-flex shrink-0 items-center gap-1.5 text-[11px] text-muted-foreground"
                    title="Updating preview"
                    aria-hidden="true"
                  >
                    <IconLoading class="size-3.5 animate-spin" />
                    <span class="hidden sm:inline">Updating</span>
                  </span>
                </Show>
              </div>
            </Show>
          </div>

          <div class="flex shrink-0 items-center gap-1.5">
            <fieldset
              class="m-0 flex min-w-0 rounded-md border border-border p-0.5"
              aria-label="View mode"
            >
              <Button
                variant="ghost"
                size="xs"
                class={`h-10 w-10 gap-1.5 px-0 shadow-none sm:h-7 lg:w-auto lg:px-2.5 ${segmentClass(viewMode() === "preview")}`}
                aria-pressed={viewMode() === "preview"}
                aria-label="Preview"
                title="Preview"
                onClick={() => setViewMode("preview")}
              >
                <IconEye class="size-3.5" />
                <span class="hidden lg:inline">Preview</span>
              </Button>
              <Button
                variant="ghost"
                size="xs"
                class={`h-10 w-10 gap-1.5 px-0 shadow-none sm:h-7 lg:w-auto lg:px-2.5 ${segmentClass(viewMode() === "html")}`}
                aria-pressed={viewMode() === "html"}
                aria-label="HTML source"
                title="HTML source"
                onClick={() => setViewMode("html")}
              >
                <IconCode class="size-3.5" />
                <span class="hidden lg:inline">HTML</span>
              </Button>
              <Show when={supportsText()}>
                <Button
                  variant="ghost"
                  size="xs"
                  class={`h-10 w-10 gap-1.5 px-0 shadow-none sm:h-7 lg:w-auto lg:px-2.5 ${segmentClass(viewMode() === "text")}`}
                  aria-pressed={viewMode() === "text"}
                  aria-label="Plain text"
                  title="Plain text"
                  onClick={() => setViewMode("text")}
                >
                  <IconText class="size-3.5" />
                  <span class="hidden lg:inline">Text</span>
                </Button>
              </Show>
            </fieldset>

            <Show when={viewMode() === "preview"}>
              <fieldset
                class="m-0 hidden min-w-0 rounded-md border border-border p-0.5 sm:flex"
                aria-label="Preview viewport"
              >
                <Button
                  variant="ghost"
                  size="xs"
                  class={`h-10 gap-1.5 px-2.5 shadow-none lg:h-7 ${segmentClass(previewMode() === "desktop")}`}
                  aria-pressed={previewMode() === "desktop"}
                  aria-label="Desktop preview"
                  title="Desktop preview"
                  onClick={() => updatePreviewMode("desktop")}
                >
                  <IconDeviceLaptop class="size-3.5" />
                  <span class="hidden lg:inline">Desktop</span>
                </Button>
                <Button
                  variant="ghost"
                  size="xs"
                  class={`h-10 gap-1.5 px-2.5 shadow-none lg:h-7 ${segmentClass(previewMode() === "mobile")}`}
                  aria-pressed={previewMode() === "mobile"}
                  aria-label="Mobile preview"
                  title="Mobile preview"
                  onClick={() => updatePreviewMode("mobile")}
                >
                  <IconDeviceMobile class="size-3.5" />
                  <span class="hidden lg:inline">Mobile</span>
                </Button>
              </fieldset>
              <fieldset
                class="m-0 hidden min-w-0 rounded-md border border-border p-0.5 sm:flex"
                aria-label="Email color scheme"
                title={
                  previewHtml() !== null && !hasDarkStyles()
                    ? "This email has no dark styles"
                    : undefined
                }
              >
                <Button
                  variant="ghost"
                  size="xs"
                  class={`h-10 gap-1.5 px-2.5 shadow-none lg:h-7 ${segmentClass(shownScheme() === "light")}`}
                  aria-pressed={shownScheme() === "light"}
                  aria-label="Light email"
                  title={hasDarkStyles() ? "Email in light mode" : undefined}
                  onClick={() => updateEmailScheme("light")}
                >
                  <IconSun class="size-3.5" />
                  <span class="hidden xl:inline">Light</span>
                </Button>
                <Button
                  variant="ghost"
                  size="xs"
                  class={`h-10 gap-1.5 px-2.5 shadow-none lg:h-7 ${segmentClass(shownScheme() === "dark")}`}
                  aria-pressed={shownScheme() === "dark"}
                  aria-label="Dark email"
                  title={hasDarkStyles() ? "Email in dark mode" : undefined}
                  disabled={!hasDarkStyles()}
                  onClick={() => updateEmailScheme("dark")}
                >
                  <IconMoon class="size-3.5" />
                  <span class="hidden xl:inline">Dark</span>
                </Button>
              </fieldset>
            </Show>

            <Button
              variant="ghost"
              size="xs"
              class="h-10 w-10 shrink-0 px-0 text-muted-foreground hover:text-foreground md:h-8 md:w-8"
              aria-label="Refresh preview"
              aria-keyshortcuts="R"
              title="Refresh preview (R)"
              onClick={refreshPreview}
            >
              <IconRefresh class={`size-4 ${isPreviewLoading() ? "animate-spin" : ""}`} />
            </Button>

            <PopoverComp
              triggerClass={buttonVariants({
                size: "sm",
                class: "h-10 w-10 gap-1.5 px-0 sm:h-8 sm:w-auto sm:px-2.5 md:px-3",
              })}
              triggerProps={{ "aria-label": "Send test email", title: "Send test email" }}
              contentProps={{ class: "w-[min(20rem,calc(100vw-1.5rem))] p-4" }}
              content={
                <div class="space-y-4 p-1">
                  <div class="space-y-1">
                    <h3 class="font-semibold text-sm tracking-tight">Send test email</h3>
                    <p class="text-muted-foreground text-xs leading-relaxed">
                      Uses a temporary Ethereal inbox. No SMTP setup needed.
                    </p>
                  </div>
                  <div class="space-y-2.5">
                    <div class="space-y-1">
                      <label for="test-to" class="font-medium text-[11px] text-muted-foreground">
                        To <span class="font-normal opacity-70">(optional)</span>
                      </label>
                      <input
                        id="test-to"
                        type="email"
                        placeholder="preview@example.com"
                        class="h-10 w-full rounded-md border border-input bg-background px-3 text-sm outline-none ring-ring placeholder:text-muted-foreground focus-visible:ring-1 sm:h-9"
                        value={recipientEmail()}
                        onInput={(e) => setRecipientEmail(e.currentTarget.value)}
                        onKeyDown={(e) => {
                          if (e.key === "Enter" && !isSendingEmail() && activeNode()) {
                            e.preventDefault()
                            void sendTestEmail()
                          }
                        }}
                      />
                    </div>
                    <div class="space-y-1">
                      <label
                        for="test-subject"
                        class="font-medium text-[11px] text-muted-foreground"
                      >
                        Subject
                      </label>
                      <input
                        id="test-subject"
                        type="text"
                        placeholder="Subject"
                        class="h-10 w-full rounded-md border border-input bg-background px-3 text-sm outline-none ring-ring focus-visible:ring-1 sm:h-9"
                        value={emailSubject()}
                        onInput={(e) => setEditedSubject(e.currentTarget.value)}
                        onKeyDown={(e) => {
                          if (e.key === "Enter" && !isSendingEmail() && activeNode()) {
                            e.preventDefault()
                            void sendTestEmail()
                          }
                        }}
                      />
                    </div>
                  </div>
                  <Button
                    size="sm"
                    class="w-full"
                    disabled={isSendingEmail() || !activeNode()}
                    onClick={sendTestEmail}
                  >
                    <Show when={isSendingEmail()} fallback={<IconSendMail class="size-4" />}>
                      <IconLoading class="size-4 animate-spin" />
                    </Show>
                    {isSendingEmail() ? "Sending…" : "Send email"}
                  </Button>
                  <Show when={emailStreamParts.length > 0}>
                    <div
                      class="space-y-2 rounded-md border border-border bg-muted/40 p-3"
                      aria-live="polite"
                    >
                      <For each={emailStreamParts}>
                        {(part) => (
                          <div class="flex gap-2 text-xs leading-relaxed">
                            {part.type === "info" && (
                              <>
                                <IconInfoCircle class="mt-0.5 size-3.5 shrink-0 text-muted-foreground" />
                                <span class="text-muted-foreground">{part.text}</span>
                              </>
                            )}
                            {part.type === "success" && (
                              <>
                                <IconCircleCheck class="mt-0.5 size-3.5 shrink-0 text-[#346538] dark:text-[#7cc47f]" />
                                <span class="min-w-0 break-all">{part.text}</span>
                              </>
                            )}
                            {part.type === "error" && (
                              <>
                                <IconAlertCircle class="mt-0.5 size-3.5 shrink-0 text-destructive" />
                                <span class="break-words text-destructive">{part.text}</span>
                              </>
                            )}
                            {part.type === "url" && part.url && (
                              <>
                                <IconExternalLink class="mt-0.5 size-3.5 shrink-0 text-muted-foreground" />
                                <a
                                  href={part.url}
                                  target="_blank"
                                  rel="noopener noreferrer"
                                  class="font-medium text-foreground underline underline-offset-2 hover:opacity-80"
                                >
                                  {part.text}
                                </a>
                              </>
                            )}
                          </div>
                        )}
                      </For>
                    </div>
                  </Show>
                </div>
              }
            >
              <IconSendMail class="size-4" />
              <span class="hidden lg:inline">Send</span>
            </PopoverComp>
          </div>
        </header>

        <main class="flex min-h-0 flex-1 flex-col overflow-hidden bg-background lg:flex-row">
          <div class="flex min-h-0 min-w-0 flex-1 flex-col overflow-hidden">
            <Show when={parts().subject !== undefined || parts().errors?.subject}>
              <div class="flex h-11 shrink-0 items-center gap-3 border-border border-b bg-card px-4 text-xs md:px-5">
                <span class="shrink-0 text-muted-foreground">Subject</span>
                <Show
                  when={!parts().errors?.subject}
                  fallback={
                    <span
                      class="min-w-0 truncate font-mono text-[11px] text-destructive dark:text-red-300"
                      title={parts().errors?.subject}
                    >
                      {parts().errors?.subject}
                    </span>
                  }
                >
                  <span class="min-w-0 truncate font-medium" title={parts().subject}>
                    {parts().subject || "(empty)"}
                  </span>
                </Show>
              </div>
            </Show>
            <Show when={viewMode() === "preview"}>
              <div class="flex min-h-0 flex-1 items-center justify-center overflow-hidden p-3 md:p-5">
                <Show
                  when={activeNode()}
                  fallback={
                    <Show when={!isLoadingTemplates()}>
                      <div class="flex max-w-xs flex-col items-center gap-4 text-center">
                        <div class="space-y-1.5">
                          <p class="font-semibold text-base tracking-tight">
                            Create your first template
                          </p>
                          <p class="text-muted-foreground text-sm leading-relaxed">
                            It's one function that returns HTML. Save the file and it shows up here.
                          </p>
                        </div>
                        <Show when={serverInfo()?.canCreateTemplates}>
                          <Button size="sm" onClick={() => setShowNewTemplate(true)}>
                            <IconPlus class="size-4" />
                            New template
                          </Button>
                        </Show>
                      </div>
                    </Show>
                  }
                >
                  <Show
                    when={!previewError()}
                    fallback={
                      <RenderErrorCard message={previewError()!} onRetry={refreshPreview} />
                    }
                  >
                    <Show
                      when={previewHtml() !== null}
                      fallback={
                        <div class="flex items-center gap-2 text-muted-foreground text-sm">
                          <IconLoading class="size-4 animate-spin" />
                          Loading preview…
                        </div>
                      }
                    >
                      <Show
                        when={previewMode() === "desktop"}
                        fallback={
                          <div class="flex h-full min-h-0 w-full items-center justify-center">
                            <div class="relative flex h-full max-h-[780px] w-full max-w-[390px] flex-col overflow-hidden rounded-[28px] border-[#1f1f1f] border-[7px] shadow-xl ring-1 ring-black/15 dark:border-[#2c2c2c] dark:ring-white/10">
                              <PreviewFrame
                                html={previewHtml()!}
                                templateKey={selectedKey()}
                                title="Email preview (mobile)"
                                colorScheme={shownScheme()}
                              />
                            </div>
                          </div>
                        }
                      >
                        <div class="preview h-full min-h-0 w-full max-w-[1100px] overflow-hidden rounded-lg border border-border shadow-sm ring-1 ring-black/[0.03] dark:ring-white/[0.06]">
                          <PreviewFrame
                            html={previewHtml()!}
                            templateKey={selectedKey()}
                            title="Email preview"
                            colorScheme={shownScheme()}
                          />
                        </div>
                      </Show>
                    </Show>
                  </Show>
                </Show>
              </div>
            </Show>

            <Show when={viewMode() !== "preview"}>
              <div class="flex min-h-0 flex-1 flex-col p-3 md:p-5">
                <div class="flex min-h-0 flex-1 flex-col overflow-hidden rounded-lg border border-border bg-card shadow-sm">
                  <div class="flex shrink-0 flex-wrap items-center justify-between gap-2 border-border border-b px-3 py-2">
                    <div class="flex min-w-0 flex-1 items-center gap-2">
                      <Show
                        when={viewMode() === "text"}
                        fallback={<IconCode class="size-3.5 shrink-0 text-muted-foreground" />}
                      >
                        <IconText class="size-3.5 shrink-0 text-muted-foreground" />
                      </Show>
                      <span class="min-w-0 truncate font-mono text-[11px] text-muted-foreground">
                        {selectedKey() ? `${selectedKey()}${fileExtension()}` : "No template"} →{" "}
                        {sourceLabel()}
                      </span>
                      <Show when={source() !== null && !sourceError()}>
                        <span class="shrink-0 font-mono text-[10px] text-muted-foreground">
                          {sourceLines().length} lines · {formatBytes(sourceBytes())}
                        </span>
                      </Show>
                    </div>
                    <div class="flex items-center gap-1.5">
                      <Button
                        size="xs"
                        variant="outline"
                        class="h-9 gap-1.5 px-2.5 sm:h-7"
                        onClick={copySource}
                        disabled={source() === null}
                        aria-label={`Copy ${sourceLabel()}`}
                      >
                        <Show when={copied()} fallback={<IconCopy class="size-3.5" />}>
                          <IconCheck class="size-3.5 text-success" />
                        </Show>
                        <span>{copied() ? "Copied" : "Copy"}</span>
                      </Button>
                      <Button
                        size="xs"
                        variant="outline"
                        class="h-9 gap-1.5 px-2.5 sm:h-7"
                        onClick={downloadSource}
                        disabled={source() === null}
                        aria-label={`Download ${sourceLabel()}`}
                      >
                        <IconDownload class="size-3.5" />
                        <span>Download</span>
                      </Button>
                    </div>
                  </div>
                  <div class="min-h-0 flex-1 overflow-auto bg-[#fbfbfa] dark:bg-[#171717]">
                    <Show
                      when={!sourceError()}
                      fallback={
                        <pre class="whitespace-pre-wrap break-words p-4 font-mono text-[11px] text-destructive leading-relaxed">
                          {sourceError()}
                        </pre>
                      }
                    >
                      <Show
                        when={previewHtml() !== null}
                        fallback={
                          <div class="flex h-full items-center justify-center gap-2 text-muted-foreground text-xs">
                            <Show when={activeNode()}>
                              <IconLoading class="size-4 animate-spin" />
                              Rendering…
                            </Show>
                            <Show when={!activeNode()}>
                              Select a template to see its {sourceLabel()}.
                            </Show>
                          </div>
                        }
                      >
                        <Show when={viewMode() === "html"} fallback={<PlainText text={source()} />}>
                          <div class="flex min-h-full min-w-max">
                            <pre
                              aria-hidden="true"
                              class="sticky left-0 z-10 shrink-0 select-none border-border border-r bg-[#f4f4f2] px-3 py-4 text-right font-mono text-[11px] text-muted-foreground leading-relaxed dark:bg-[#1d1d1d]"
                            >
                              {sourceLines()
                                .map((_, index) => index + 1)
                                .join("\n")}
                            </pre>
                            <pre class="min-w-0 flex-1 px-4 py-4 font-mono text-[11px] text-foreground/90 leading-relaxed">
                              {source()}
                            </pre>
                          </div>
                        </Show>
                      </Show>
                    </Show>
                  </div>
                </div>
              </div>
            </Show>
          </div>

          <Show when={isLoadingTemplates() || allFiles().length > 0}>
            <VariableEditor
              templateName={selectedKey()}
              adapter={serverInfo()?.adapter}
              refreshKey={reloadKey()}
              onParamsChange={handleParamsChange}
            />
          </Show>
        </main>
      </div>

      <NewTemplateDialog
        open={showNewTemplate()}
        starters={serverInfo()?.starters ?? []}
        extension={fileExtension()}
        onClose={() => setShowNewTemplate(false)}
        onAfterClose={handleNewTemplateDialogClosed}
        onCreated={handleTemplateCreated}
      />
    </div>
  )
}

/** Wraps like a mail client does, or says how to add a plain-text version. */
function PlainText(props: { text: string | null }) {
  return (
    <Show
      when={props.text !== null}
      fallback={
        <div class="flex h-full flex-col items-center justify-center gap-1.5 p-4 text-center">
          <p class="font-medium text-sm">No plain-text version</p>
          <p class="text-muted-foreground text-xs leading-relaxed">
            Export a <code class="font-mono text-foreground">text</code> function next to the
            template to add one.
          </p>
        </div>
      }
    >
      <pre class="max-w-[80ch] whitespace-pre-wrap break-words p-4 font-mono text-foreground/90 text-xs leading-relaxed">
        {props.text}
      </pre>
    </Show>
  )
}

function SidebarLoading() {
  return (
    <output class="block space-y-1.5 px-2 py-1">
      <span class="sr-only">Loading templates</span>
      <div class="h-7 w-4/5 animate-pulse rounded-md bg-muted" />
      <div class="h-7 w-3/5 animate-pulse rounded-md bg-muted" />
      <div class="h-7 w-2/3 animate-pulse rounded-md bg-muted" />
    </output>
  )
}

function SidebarEmpty(props: { extension: string }) {
  return (
    <p class="px-2 py-1 text-muted-foreground text-xs leading-relaxed">
      No <code class="font-mono">{props.extension}</code> templates yet.
    </p>
  )
}

function RenderErrorCard(props: { message: string; onRetry: () => void }) {
  return (
    <div class="w-full max-w-2xl overflow-hidden rounded-lg border border-destructive/25 bg-card shadow-sm">
      <div class="flex items-start gap-3 border-destructive/20 border-b bg-destructive/10 px-4 py-3">
        <span class="mt-0.5 flex size-7 shrink-0 items-center justify-center rounded-md bg-destructive/15 text-destructive">
          <IconAlertTriangle class="size-4" />
        </span>
        <div class="min-w-0 flex-1 space-y-0.5">
          <p class="font-medium text-sm">Template failed to render</p>
          <p class="text-[11px] text-muted-foreground leading-relaxed">
            Save a fix and the preview reloads.
          </p>
        </div>
        <Button
          size="xs"
          variant="outline"
          class="h-9 shrink-0 gap-1.5 px-2.5 sm:h-7"
          onClick={props.onRetry}
        >
          <IconRefresh class="size-3.5" />
          Retry
        </Button>
      </div>
      <pre class="max-h-[50vh] overflow-auto whitespace-pre-wrap break-words p-4 font-mono text-[11px] text-destructive leading-relaxed dark:text-red-300">
        {props.message}
      </pre>
    </div>
  )
}
