export type FileNode = {
  name: string
  path: string
  type: "file" | "folder"
  children?: FileNode[]
}

export type AdapterName = "ts" | "rust"

export type RenderResult = {
  html: string
  /** Content type override, e.g. "text/plain" for plaintext fallbacks */
  contentType?: string
}

export interface EmailAdapter {
  name: AdapterName
  /** File extensions this adapter handles */
  extensions: string[]
  /** Render an email by filename and params */
  render(dir: string, filename: string, params: Record<string, unknown>): Promise<RenderResult>
  /** Scan directory for template files */
  scan(dir: string): FileNode[]
}
