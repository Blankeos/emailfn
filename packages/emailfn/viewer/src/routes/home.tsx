import type { FileNode } from "../types"
import { useElementSize } from "bagon-hooks"
import { createEffect, createSignal, For, onCleanup, onMount, Show } from "solid-js"
import { createStore, unwrap } from "solid-js/store"
import { Toaster, toast } from "solid-sonner"
import {
  IconAlertCircle,
  IconBook,
  IconCircleCheck,
  IconDeviceLaptop,
  IconDeviceMobile,
  IconExternalLink,
  IconFileTextSpark,
  IconInfoCircle,
  IconLoading,
  IconMoon,
  IconSendMail,
  IconSun,
} from "../assets/icons"
import { Button } from "../components/button"
import { PopoverComp } from "../components/popover"
import { SimpleFileTree, useSimpleFileTree } from "../components/simple-file-tree"
import { VariableEditor } from "../components/variable-editor"
import { useThemeContext } from "../contexts/theme.context"
import { debounce } from "../utils/debounce"

export default function Home() {
  const [selectedTemplate, setSelectedTemplate] = createSignal<FileNode | null>(null)
  const [reloadKey, setReloadKey] = createSignal(0)
  const [previewMode, setPreviewMode] = createSignal<"desktop" | "mobile">("desktop")
  const [previewHtml, setPreviewHtml] = createSignal<string | null>(null)
  const [previewError, setPreviewError] = createSignal<string | null>(null)
  const [isPreviewLoading, setIsPreviewLoading] = createSignal(false)
  const [params, setParams] = createSignal<Record<string, any>>({})
  const [paramsReadyForTemplate, setParamsReadyForTemplate] = createSignal<string | null>(null)
  const [showSidebar, setShowSidebar] = createSignal(false)
  const [isMobileView, setIsMobileView] = createSignal(false)
  const { ref } = useElementSize()
  let previewRequestId = 0

  const { fileStructure, expandedFolders, loadingPaths, setSelectedNode, ...fileTreeProps } =
    useSimpleFileTree({
      query: {
        queryInputPath: "/",
        queryFn: async (_queryInputPath: string) => {
          const res = await fetch("/api/templates")
          const _templates: FileNode[] = await res.json()
          return _templates
        },
        enabled: true,
      },
    })

  createEffect(() => {
    if (selectedTemplate()) return
    const _fileStructure = unwrap(fileStructure)
    const firstFile = _fileStructure?.children?.find((node) => node.type === "file")
    if (firstFile) {
      setSelectedTemplate(firstFile)
      setSelectedNode(firstFile)
    }
  })

  onMount(() => {
    const mq = window.matchMedia("(max-width: 767px)")
    const updateMobile = () => setIsMobileView(mq.matches)
    updateMobile()
    mq.addEventListener("change", updateMobile)
    onCleanup(() => mq.removeEventListener("change", updateMobile))

    const protocol = window.location.protocol === "https:" ? "wss:" : "ws:"
    const ws = new WebSocket(`${protocol}//${window.location.host}`)
    ws.onmessage = async (msg) => {
      if (msg.data === "reload") {
        setReloadKey((k) => k + 1)
        toast.info("Templates updated", { duration: 2000 })
      }
    }
    ws.onerror = () => {}
  })

  const debouncedFetchPreview = debounce(fetchPreview, 80)

  createEffect(() => {
    reloadKey()
    const template = selectedTemplate()
    if (!template) {
      setIsPreviewLoading(false)
      return
    }
    if (paramsReadyForTemplate() !== template.path) {
      setIsPreviewLoading(false)
      return
    }

    const requestId = ++previewRequestId
    setIsPreviewLoading(true)
    debouncedFetchPreview(template.name, params(), requestId).catch((error) => {
      if (requestId !== previewRequestId) return
      setIsPreviewLoading(false)
      const msg = String(error)
      setPreviewError(msg)
      setPreviewHtml(null)
      toast.error(msg)
    })
    onCleanup(() => debouncedFetchPreview.cancel())
  })

  async function fetchPreview(name: string, p: Record<string, any>, requestId: number) {
    if (requestId !== previewRequestId) return
    setPreviewError(null)
    const searchParams = new URLSearchParams()
    searchParams.set("template", name)
    for (const [key, value] of Object.entries(p)) {
      searchParams.set(key, String(value))
    }

    try {
      const res = await fetch(`/api/render?${searchParams.toString()}`)
      const data = await res.json()
      if (requestId !== previewRequestId) return

      if (data.error) {
        setPreviewError(data.error)
        setPreviewHtml(null)
        toast.error(data.error)
      } else {
        setPreviewHtml(data.html)
        setPreviewError(null)
      }
    } catch (e) {
      if (requestId !== previewRequestId) return
      const msg = String(e)
      setPreviewError(msg)
      setPreviewHtml(null)
      toast.error(msg)
    } finally {
      if (requestId === previewRequestId) setIsPreviewLoading(false)
    }
  }

  function handleTemplateSelect(fileNode: FileNode) {
    if (fileNode.type === "file") {
      const isSameTemplate = selectedTemplate()?.path === fileNode.path
      setSelectedTemplate(fileNode)
      setSelectedNode(fileNode)

      if (!isSameTemplate) {
        setParams({})
        setParamsReadyForTemplate(null)
      }
      if (isMobileView()) setShowSidebar(false)
    }
  }

  function handleParamsChange(newParams: Record<string, any>) {
    const template = selectedTemplate()
    setParams(newParams)
    if (template) setParamsReadyForTemplate(template.path)
  }

  const getIframeStyles = () => {
    if (previewMode() === "mobile") {
      return { width: "20rem", height: "500px" }
    }
    return { width: "100%", height: "100%" }
  }

  const { toggleTheme, inferredTheme } = useThemeContext()

  const [recipientEmail, setRecipientEmail] = createSignal("")
  const [emailSubject, setEmailSubject] = createSignal("Test email")
  const [isSendingEmail, setIsSendingEmail] = createSignal(false)
  const [emailStreamParts, setEmailStreamParts] = createStore<{ type: string; text: string; url?: string }[]>([])

  async function sendTestEmail() {
    const template = selectedTemplate()
    if (!template) {
      toast.error("Select a template first")
      return
    }

    setIsSendingEmail(true)
    setEmailStreamParts([{ type: "info", text: "Creating Ethereal inbox and rendering template..." }])

    try {
      const res = await fetch("/api/send-test", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          template: template.name,
          to: recipientEmail(),
          subject: emailSubject(),
          params: params(),
        }),
      })
      const data = await res.json()

      if (!res.ok || data.error) {
        throw new Error(data.error || "Failed to send test email")
      }

      setEmailStreamParts([
        { type: "success", text: `Message sent: ${data.messageId}` },
        ...(data.previewUrl
          ? [{ type: "url", text: "Preview URL", url: data.previewUrl }]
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

  return (
    <div class="flex h-screen bg-background text-foreground">
      <Toaster
        position="bottom-right"
        toastOptions={{
          duration: 4000,
        }}
      />
      <Show when={isMobileView() && showSidebar()}>
        <button
          type="button"
          class="fixed inset-0 z-40 bg-black/50 md:hidden"
          aria-label="Close menu"
          onClick={() => setShowSidebar(false)}
        />
      </Show>
      <aside
        class={`flex shrink-0 flex-col border-r border-sidebar-border bg-sidebar ${
          isMobileView()
            ? showSidebar()
              ? "fixed left-0 top-0 z-50 h-full w-64"
              : "hidden"
            : "relative w-60"
        }`}
      >
        <div class="border-b border-sidebar-border px-4 py-4">
          <div class="flex items-center gap-2.5">
            <span class="flex size-8 items-center justify-center rounded-md border border-border bg-card">
              <IconFileTextSpark class="size-4 text-foreground" />
            </span>
            <div class="min-w-0">
              <p class="truncate text-sm font-semibold tracking-tight text-sidebar-foreground">
                emailfn
              </p>
              <p class="text-[11px] text-muted-foreground">Template preview</p>
            </div>
          </div>
        </div>
        <div class="flex-1 overflow-y-auto px-2 py-3">
          <p class="mb-2 px-2 text-[10px] font-medium uppercase tracking-[0.08em] text-muted-foreground">
            Templates
          </p>
          <SimpleFileTree
            initialNode={fileStructure}
            expandedFolders={expandedFolders}
            loadingPaths={loadingPaths}
            setSelectedNode={setSelectedNode}
            onFolderOrFileSelect={handleTemplateSelect}
            displayFiles={true}
            showRoot={false}
            {...fileTreeProps}
          />
        </div>
        <div class="flex flex-col gap-1 border-t border-sidebar-border p-3">
          <Button
            size="sm"
            variant="ghost"
            class="h-8 w-full justify-start gap-2 px-2 text-muted-foreground hover:text-foreground"
            onClick={toggleTheme}
          >
            <Show when={inferredTheme() === "light"}>
              <IconMoon class="size-4 shrink-0 opacity-70" />
              Dark mode
            </Show>
            <Show when={inferredTheme() === "dark"}>
              <IconSun class="size-4 shrink-0 opacity-70" />
              Light mode
            </Show>
          </Button>
          <Button
            size="sm"
            variant="ghost"
            class="h-8 w-full justify-start gap-2 px-2 text-muted-foreground hover:text-foreground"
            as="a"
            href="https://github.com"
            target="_blank"
            rel="noopener noreferrer"
          >
            <IconBook class="size-4 shrink-0 opacity-70" />
            Docs
            <IconExternalLink class="ml-auto size-3.5 shrink-0 opacity-50" />
          </Button>
        </div>
      </aside>

      <div class="flex min-w-0 flex-1 flex-col">
        <header class="flex shrink-0 items-center justify-between gap-4 border-b border-border bg-card/80 px-4 py-2.5 backdrop-blur-sm">
          <div class="flex min-w-0 items-center gap-2">
            <Button
              variant="ghost"
              size="xs"
              class="h-8 w-8 shrink-0 px-0 md:hidden"
              aria-label="Open templates"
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
            <Show when={selectedTemplate()}>
              <div class="flex min-w-0 items-center gap-2">
                <span class="truncate font-mono text-xs text-muted-foreground">
                  {selectedTemplate()!.name}
                </span>
                <Show when={isPreviewLoading()}>
                  <span
                    class="inline-flex items-center gap-1.5 text-[11px] text-muted-foreground"
                    title="Updating preview"
                  >
                    <IconLoading class="size-3.5 animate-spin" />
                    <span class="hidden sm:inline">Updating</span>
                  </span>
                </Show>
              </div>
            </Show>
            <Show when={!selectedTemplate()}>
              <span class="text-xs text-muted-foreground">No template selected</span>
            </Show>
          </div>

          <div class="flex items-center gap-1.5">
            <div
              class="flex rounded-md border border-border p-0.5"
              role="group"
              aria-label="Preview viewport"
            >
              <Button
                variant={previewMode() === "desktop" ? "default" : "ghost"}
                size="xs"
                class="h-7 gap-1.5 px-2.5 shadow-none max-[479px]:gap-0 max-[479px]:px-2"
                onClick={() => setPreviewMode("desktop")}
              >
                <IconDeviceLaptop class="size-3.5" />
                <span class="max-[479px]:hidden">Desktop</span>
              </Button>
              <Button
                variant={previewMode() === "mobile" ? "default" : "ghost"}
                size="xs"
                class="h-7 gap-1.5 px-2.5 shadow-none max-[479px]:gap-0 max-[479px]:px-2"
                onClick={() => setPreviewMode("mobile")}
              >
                <IconDeviceMobile class="size-3.5" />
                <span class="max-[479px]:hidden">Mobile</span>
              </Button>
            </div>

            <PopoverComp
              content={
                <div class="space-y-4 p-1">
                  <div class="space-y-1">
                    <h3 class="text-sm font-semibold tracking-tight">Send test email</h3>
                    <p class="text-xs text-muted-foreground">
                      Zero setup: emailfn creates a temporary Ethereal inbox for each send.
                    </p>
                  </div>
                  <div class="space-y-2">
                    <input
                      type="email"
                      placeholder="recipient@example.com (optional)"
                      class="h-9 w-full rounded-md border border-input bg-background px-3 text-sm outline-none ring-ring focus-visible:ring-1"
                      value={recipientEmail()}
                      onInput={(e) => setRecipientEmail(e.currentTarget.value)}
                    />
                    <input
                      type="text"
                      placeholder="Subject"
                      class="h-9 w-full rounded-md border border-input bg-background px-3 text-sm outline-none ring-ring focus-visible:ring-1"
                      value={emailSubject()}
                      onInput={(e) => setEmailSubject(e.currentTarget.value)}
                    />
                  </div>
                  <Button
                    size="sm"
                    class="w-full"
                    disabled={isSendingEmail() || !selectedTemplate()}
                    onClick={sendTestEmail}
                  >
                    <Show when={isSendingEmail()} fallback={<IconSendMail class="size-4" />}>
                      <IconLoading class="size-4 animate-spin" />
                    </Show>
                    {isSendingEmail() ? "Sending..." : "Send email"}
                  </Button>
                  <Show when={emailStreamParts.length > 0}>
                    <div class="space-y-2 rounded-md border border-border bg-muted/40 p-3">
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
                                <IconCircleCheck class="mt-0.5 size-3.5 shrink-0 text-[#346538]" />
                                <span>{part.text}</span>
                              </>
                            )}
                            {part.type === "error" && (
                              <>
                                <IconAlertCircle class="mt-0.5 size-3.5 shrink-0 text-destructive" />
                                <span class="text-destructive">{part.text}</span>
                              </>
                            )}
                            {part.type === "url" && (
                              <>
                                <IconExternalLink class="mt-0.5 size-3.5 shrink-0 text-muted-foreground" />
                                <span class="min-w-0 truncate">
                                  {part.text}:{" "}
                                  <a
                                    href={part.url}
                                    target="_blank"
                                    rel="noopener noreferrer"
                                    class="font-medium text-foreground underline-offset-2 hover:underline"
                                  >
                                    Open preview
                                  </a>
                                </span>
                              </>
                            )}
                          </div>
                        )}
                      </For>
                    </div>
                  </Show>
                </div>
              }
              contentProps={{ class: "p-4" }}
            >
              <Button size="sm" class="h-8 gap-1.5 max-[479px]:gap-0 max-[479px]:px-2">
                <IconSendMail class="size-4" />
                <span class="max-[479px]:hidden">Send</span>
              </Button>
            </PopoverComp>
          </div>
        </header>

        <main class="flex min-h-0 flex-1 flex-col overflow-hidden bg-background">
          <div class="flex min-h-0 flex-1 items-center justify-center p-3 md:p-6">
            <Show
              when={selectedTemplate()}
              fallback={
                <div class="flex max-w-sm flex-col items-center gap-3 text-center">
                  <span class="flex size-12 items-center justify-center rounded-lg border border-border bg-card">
                    <IconFileTextSpark class="size-6 text-muted-foreground" />
                  </span>
                  <p class="text-sm font-medium">Choose a template</p>
                  <p class="text-xs text-muted-foreground">
                    Pick a file from the sidebar to render a live preview.
                  </p>
                </div>
              }
            >
              <Show
                when={previewHtml()}
                fallback={
                  <Show
                    when={previewError()}
                    fallback={
                      <div class="flex items-center gap-2 text-sm text-muted-foreground">
                        <IconLoading class="size-4" />
                        Loading preview…
                      </div>
                    }
                  >
                    <div class="flex max-w-lg gap-3 rounded-lg border border-border bg-[#fdebec] px-4 py-3 text-sm text-[#9f2f2d] dark:bg-[#3a2224] dark:text-[#f0b4b0]">
                      <IconAlertCircle class="mt-0.5 size-4 shrink-0" />
                      <span class="font-mono text-xs leading-relaxed">{previewError()}</span>
                    </div>
                  </Show>
                }
              >
                <div
                  ref={ref}
                  class="preview min-h-0 overflow-hidden rounded-lg border border-border bg-white shadow-sm ring-1 ring-black/[0.03] transition-shadow duration-200 hover:shadow-md dark:bg-[#fafafa] dark:ring-white/[0.06]"
                  style={getIframeStyles()}
                >
                  <iframe
                    class="h-full w-full bg-white"
                    srcdoc={previewHtml()!}
                    title="Email preview"
                  />
                </div>
              </Show>
            </Show>
          </div>

          <VariableEditor
            templateName={selectedTemplate()?.name ?? null}
            onParamsChange={handleParamsChange}
          />
        </main>
      </div>
    </div>
  )
}