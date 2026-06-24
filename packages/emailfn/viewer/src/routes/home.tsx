import type { FileNode } from "@/types"
import { useElementSize } from "bagon-hooks"
import { onMount as createEffect, createSignal, For, Show } from "solid-js"
import { createStore, unwrap } from "solid-js/store"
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
import { useThemeContext } from "../contexts/theme.context"

export default function Home() {
  const [selectedTemplate, setSelectedTemplate] = createSignal<FileNode | null>(null)
  const [reloadKey, setReloadKey] = createSignal(0)
  const [previewMode, setPreviewMode] = createSignal<"desktop" | "mobile">("desktop")
  const { ref, width, height } = useElementSize()

  const { fileStructure, expandedFolders, loadingPaths, setSelectedNode, ...fileTreeProps } = useSimpleFileTree({
    query: {
      queryInputPath: "/", // Root by default because it fetches all files from `/`
      queryFn: async (_queryInputPath: string) => {
        const res = await fetch("/api/templates")
        const _templates: FileNode[] = await res.json()
        return _templates
      },
      enabled: true,
    },
  })

  // Select first on mount
  createEffect(() => {
    const _fileStructure = unwrap(fileStructure)
    const firstFile = _fileStructure?.children?.at(0)
    if (firstFile) {
      setSelectedTemplate(firstFile)
    }
  })

  // Subscribe to HMR
  createEffect(() => {
    const ws = new WebSocket("ws://localhost:3333")
    ws.onmessage = async (msg) => {
      if (msg.data === "reload") {
        setReloadKey(reloadKey() + 1)
        // Reload templates list
        // templatesQuery.refetch()
      }
    }
  })

  const getIframeStyles = () => {
    if (previewMode() === "mobile") {
      return { width: "20rem", height: "500px" }
    } else {
      return { width: "100%", height: "800px" }
    }
  }

  const { toggleTheme, inferredTheme } = useThemeContext()

  const [emailStreamParts, setEmailStreamParts] = createStore<{ type: string; text: string }[]>([])

  createEffect(() => {
    // Simulate streaming email status updates
    setTimeout(() => {
      setEmailStreamParts([{ type: "info", text: "Credentials obtained, sending message..." }])
    }, 1000)

    setTimeout(() => {
      setEmailStreamParts((parts) => [
        ...parts,
        { type: "success", text: "Message sent: b658f8ca-6296-ccf4-8306-87d57a0b4321@example.com" },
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


  function handleFileOrFolderSelect(fileNode: FileNode) {
      if (fileNode.type === "file") {
        setSelectedTemplate(fileNode)
        setSelectedNode(fileNode)
      }
  }

  return (
    <div class="flex h-screen bg-background">
      <aside class="w-64 border-r bg-sidebar">
        <div class="flex h-full flex-col">
          <div class="flex h-14 items-center border-b px-4">
            <h2 class="font-semibold text-lg">Email Templates</h2>
          </div>
          <div class="flex-1 px-4 py-4">
            {/* 🪲 DEBUGGING */}
            {/*<pre class="text-xs">{JSON.stringify(fileStructure, null, 2)}</pre>*/}

            <SimpleFileTree
              initialNode={fileStructure}
              expandedFolders={expandedFolders}
              loadingPaths={loadingPaths}
              onFolderOrFileSelect={handleFileOrFolderSelect}
              // toggleFolder={toggleFolder}
              // onFolderClick={(clickedPath) => {
              //   _setPathToQuery(clickedPath.path)
              // }}
              // setSelectedNode={(node) => {
              //   if (node?.type === "folder") {
              //     fileTreeProps.setSelectedNode(node)
              //   }
              // }}
              displayFiles={true}
              showRoot={false}
              {...fileTreeProps}
            />
            {/*<nav class="space-y-1">
              <For each={templates()}>
                {(t) => (
                  <Button
                    variant={selectedTemplate() === t ? "default" : "ghost"}
                    class="w-full justify-start"
                    onClick={() => setSelectedTemplate(t)}
                  >
                    <IconFileTextSpark />  {t.name}
                  </Button>
                )}
              </For>
            </nav>*/}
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

      <div class="flex flex-1 flex-col items-center">
        <header class="mb-4 flex w-full justify-between gap-2 bg-card px-2 py-0.5">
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

            <span class="text-xs">
              {width()}px {height()}px
            </span>
          </div>

          <div class="self-end">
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

                  {/* will be streamed */}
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

                  <div class="border-t pt-2">
                    <p class="text-muted-foreground text-xs">
                      Powered by{" "}
                      <a
                        href="https://ethereal.email"
                        target="_blank"
                        class="text-blue-600 hover:underline"
                        rel="noopener"
                      >
                        Ethereal Email
                      </a>
                    </p>
                  </div>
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

        <main class="flex w-full flex-1 items-center justify-center p-4">
          {selectedTemplate() && (
            <>
              <iframe
                ref={ref}
                src={`/emails/${selectedTemplate()?.name}?r=${reloadKey()}`}
                // Emails in Gmail always have a white background
                class="preview resize rounded border bg-white shadow"
                style={getIframeStyles()}
              />
            </>
          )}
        </main>

        <footer></footer>
      </div>
    </div>
  )
}
