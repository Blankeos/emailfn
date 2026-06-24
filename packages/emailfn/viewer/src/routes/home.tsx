import type { FileNode } from "../types"
import { useElementSize } from "bagon-hooks"
import { createEffect, createSignal, For, onMount, Show } from "solid-js"
import { createStore, unwrap } from "solid-js/store"
import { Toaster, toast } from "solid-sonner"
import {
  IconArrowUpRight,
  IconDeviceLaptop,
  IconDeviceMobile,
  IconMoon,
  IconSendMail,
  IconSun,
} from "../assets/icons"
import { Button } from "../components/button"
import { PopoverComp } from "../components/popover"
import { SimpleFileTree, useSimpleFileTree } from "../components/simple-file-tree"
import { VariableEditor } from "../components/variable-editor"
import { useThemeContext } from "../contexts/theme.context"

export default function Home() {
  const [selectedTemplate, setSelectedTemplate] = createSignal<FileNode | null>(null)
  const [reloadKey, setReloadKey] = createSignal(0)
  const [previewMode, setPreviewMode] = createSignal<"desktop" | "mobile">("desktop")
  const [previewHtml, setPreviewHtml] = createSignal<string | null>(null)
  const [previewError, setPreviewError] = createSignal<string | null>(null)
  const [params, setParams] = createSignal<Record<string, any>>({})
  const { ref, width, height } = useElementSize()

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

  // Select first available template once the tree is loaded
  createEffect(() => {
    if (selectedTemplate()) return
    const _fileStructure = unwrap(fileStructure)
    const firstFile = _fileStructure?.children?.find((node) => node.type === "file")
    if (firstFile) {
      setSelectedTemplate(firstFile)
      setSelectedNode(firstFile)
    }
  })

  // Subscribe to HMR
  onMount(() => {
    const protocol = window.location.protocol === "https:" ? "wss:" : "ws:"
    const ws = new WebSocket(`${protocol}//${window.location.host}`)
    ws.onmessage = async (msg) => {
      if (msg.data === "reload") {
        setReloadKey((k) => k + 1)
        toast.info("Templates updated", { duration: 2000 })
      }
    }
    ws.onerror = () => {
      // Silently ignore — server might not be up yet
    }
  })

  // Fetch preview HTML when template, params, or HMR reload key changes
  createEffect(() => {
    reloadKey()
    const template = selectedTemplate()
    if (!template) return

    fetchPreview(template.name, params())
  })

  async function fetchPreview(name: string, p: Record<string, any>) {
    setPreviewError(null)
    const searchParams = new URLSearchParams()
    searchParams.set("template", name)
    for (const [key, value] of Object.entries(p)) {
      searchParams.set(key, String(value))
    }

    try {
      const res = await fetch(`/api/render?${searchParams.toString()}`)
      const data = await res.json()

      if (data.error) {
        setPreviewError(data.error)
        setPreviewHtml(null)
        toast.error(data.error)
      } else {
        setPreviewHtml(data.html)
        setPreviewError(null)
      }
    } catch (e) {
      const msg = String(e)
      setPreviewError(msg)
      setPreviewHtml(null)
      toast.error(msg)
    }
  }

  function handleTemplateSelect(fileNode: FileNode) {
    if (fileNode.type === "file") {
      const isSameTemplate = selectedTemplate()?.path === fileNode.path
      setSelectedTemplate(fileNode)
      setSelectedNode(fileNode)

      // Only clear params when moving to a different template. Re-clicking the
      // current template should not wipe the variable editor defaults/values.
      if (!isSameTemplate) {
        setParams({})
      }
    }
  }

  function handleParamsChange(newParams: Record<string, any>) {
    setParams(newParams)
    // The effect above will trigger the re-fetch
  }

  const getIframeStyles = () => {
    if (previewMode() === "mobile") {
      return { width: "20rem", height: "500px" }
    }
    return { width: "100%", height: "100%" }
  }

  const { toggleTheme, inferredTheme } = useThemeContext()

  const [emailStreamParts, setEmailStreamParts] = createStore<{ type: string; text: string }[]>([])

  onMount(() => {
    setTimeout(() => {
      setEmailStreamParts([{ type: "info", text: "Credentials obtained, sending message..." }])
    }, 1000)

    setTimeout(() => {
      setEmailStreamParts((parts) => [
        ...parts,
        {
          type: "success",
          text:
            "Message sent: b658f8ca-6296-ccf4-8306-87d57a0b4321@example.com",
        },
      ])
    }, 2000)

    setTimeout(() => {
      setEmailStreamParts((parts) => [
        ...parts,
        {
          type: "url",
          text: "Preview URL: https://ethereal.email/message/WaPu7QsssRQCysQBWaPu7nSCFzXO",
        },
      ])
    }, 3000)
  })

  return (
    <div class="flex h-screen bg-background">
      <Toaster
        position="bottom-right"
        toastOptions={{
          duration: 4000,
        }}
      />
      <aside class="w-64 border-r bg-sidebar">
        <div class="flex h-full flex-col">
          <div class="flex h-14 items-center border-b px-4">
            <h2 class="font-semibold text-lg">Email Templates</h2>
          </div>
          <div class="flex-1 overflow-y-auto px-4 py-4">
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
          <div class="flex gap-2 border-t p-4">
            <Button size="sm" variant="outline" class="w-full justify-start" onClick={toggleTheme}>
              <Show when={inferredTheme() === "light"}>
                <IconMoon class="mr-2 h-4 w-4" />
                Dark Mode
              </Show>
              <Show when={inferredTheme() === "dark"}>
                <IconSun class="mr-2 h-4 w-4" />
                Light Mode
              </Show>
            </Button>
            <Button size="sm" variant="ghost" class="w-full justify-start">
              <IconArrowUpRight />
              Docs
            </Button>
          </div>
        </div>
      </aside>

      <div class="flex flex-1 flex-col">
        <header class="flex w-full items-center justify-between border-b bg-card px-4 py-2">
          <div class="flex items-center gap-2">
            <Button
              variant={previewMode() === "desktop" ? "default" : "outline"}
              size="sm"
              onClick={() => setPreviewMode("desktop")}
            >
              <IconDeviceLaptop class="mr-2 h-4 w-4" />
              Desktop
            </Button>
            <Button
              variant={previewMode() === "mobile" ? "default" : "outline"}
              size="sm"
              onClick={() => setPreviewMode("mobile")}
            >
              <IconDeviceMobile class="mr-2 h-4 w-4" />
              Mobile
            </Button>
          </div>

          <div class="flex items-center gap-2">
            <PopoverComp
              content={
                <div class="space-y-4 p-4">
                  <h3 class="font-semibold text-sm">Send Test Email</h3>
                  <div class="space-y-2">
                    <input
                      type="email"
                      placeholder="Recipient email"
                      class="w-full rounded-md border bg-background px-3 py-2 text-sm"
                    />
                    <input
                      type="text"
                      placeholder="Subject"
                      class="w-full rounded-md border bg-background px-3 py-2 text-sm"
                      value="Test Email"
                    />
                  </div>
                  <Button size="sm" class="w-full">
                    <IconSendMail class="mr-2 h-4 w-4" />
                    Send Email
                  </Button>
                  <Show when={emailStreamParts.length > 0}>
                    <div class="mt-4 space-y-2">
                      <For each={emailStreamParts}>
                        {(part) => (
                          <div class="text-xs">
                            {part.type === "info" && (
                              <span class="text-muted-foreground">{part.text}</span>
                            )}
                            {part.type === "success" && <span>{part.text}</span>}
                            {part.type === "url" && (
                              <span class="block truncate">
                                {part.text.split(": ")[0]}:{" "}
                                <a
                                  href={part.text.split(": ")[1]}
                                  target="_blank"
                                  class="text-blue-600 hover:underline"
                                >
                                  {part.text.split(": ")[1]}
                                </a>
                              </span>
                            )}
                          </div>
                        )}
                      </For>
                    </div>
                  </Show>
                </div>
              }
            >
              <Button size="sm">
                <IconSendMail />
                Send
              </Button>
            </PopoverComp>
          </div>
        </header>

        <main class="flex flex-1 flex-col overflow-hidden">
          <div class="flex flex-1 items-center justify-center p-4">
            <Show
              when={selectedTemplate()}
              fallback={
                <p class="text-sm text-muted-foreground">
                  Select a template to preview
                </p>
              }
            >
              <Show
                when={previewHtml()}
                fallback={
                  <Show
                    when={previewError()}
                    fallback={
                      <p class="text-sm text-muted-foreground">Loading preview...</p>
                    }
                  >
                    <div class="rounded-md border border-error/30 bg-error/5 px-4 py-3 text-sm text-error">
                      {previewError()}
                    </div>
                  </Show>
                }
              >
                <div
                  ref={ref}
                  class="preview overflow-hidden rounded-lg border bg-white shadow-sm"
                  style={getIframeStyles()}
                >
                  <iframe
                    class="h-full w-full"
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
