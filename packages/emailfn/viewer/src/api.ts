import type { FileNode, ParamsSchema, RenderResponse, ServerInfo } from "./types"

export type RenderedEmail = RenderResponse & { html: string }

/**
 * Where the viewer gets its templates. The CLI talks to its server; the site's playground answers
 * from templates bundled with the page.
 */
export interface ViewerApi {
  info(): Promise<ServerInfo>
  templates(): Promise<FileNode[]>
  params(template: string): Promise<ParamsSchema>
  render(template: string, params: Record<string, unknown>): Promise<RenderedEmail>
  /** Leave out to hide "New template". Resolves to the new template's key. */
  create?(input: { name: string; starter: string }): Promise<string>
  /** Leave out to hide "Send test". */
  sendTest?(input: {
    template: string
    to: string
    subject: string
    params: Record<string, unknown>
  }): Promise<{ messageId: string; previewUrl: string | null }>
  /** Calls back when files change and when the connection drops or returns. */
  subscribe?(events: { onReload(): void; onConnection(connected: boolean): void }): () => void
}

async function request<T>(url: string, failure: string, body?: unknown): Promise<T> {
  const res = await fetch(
    url,
    body === undefined
      ? undefined
      : {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(body),
        }
  )
  const data = await res.json().catch(() => null)
  if (!res.ok || !data || data.error) throw new Error(data?.error || `${failure} (${res.status})`)
  return data
}

const RECONNECT_DELAY_MS = 1200

export const httpApi: ViewerApi = {
  info: () => request("/api/info", "Could not reach the server"),
  templates: () => request("/api/templates", "Could not load templates"),
  params: (template) =>
    request(`/api/params?template=${encodeURIComponent(template)}`, "Could not load variables"),
  render: async (template, params) => {
    const result = await request<RenderResponse>("/api/render", "Render failed", {
      template,
      params,
    })
    if (typeof result.html !== "string") throw new Error("Render failed")
    return { ...result, html: result.html }
  },
  create: async (input) => {
    const created = await request<{ template: string }>(
      "/api/create",
      "Could not create template",
      input
    )
    return created.template
  },
  sendTest: (input) => request("/api/send-test", "Failed to send test email", input),
  subscribe: ({ onReload, onConnection }) => {
    let disposed = false
    let socket: WebSocket | null = null
    let timer: ReturnType<typeof setTimeout> | null = null

    const connect = () => {
      if (disposed) return
      const protocol = window.location.protocol === "https:" ? "wss:" : "ws:"
      socket = new WebSocket(`${protocol}//${window.location.host}`)
      socket.onmessage = (message) => {
        if (message.data === "reload") onReload()
      }
      socket.onopen = () => onConnection(true)
      socket.onclose = () => {
        if (disposed) return
        onConnection(false)
        timer = setTimeout(connect, RECONNECT_DELAY_MS)
      }
      socket.onerror = () => socket?.close()
    }
    connect()

    return () => {
      disposed = true
      if (timer) clearTimeout(timer)
      socket?.close()
    }
  },
}
