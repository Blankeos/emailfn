export type FileNode = {
  name: string
  path: string
  type: "file" | "folder"
  children?: FileNode[]
}

export type AdapterName = "ts" | "rust" | "dart" | "go" | "ruby" | "python"

export type RenderResult = {
  html: string
  /** Content type override, e.g. "text/plain" for plaintext fallbacks */
  contentType?: string
}

export interface EmailAdapter {
  name: AdapterName
  /** File extensions this adapter handles */
  extensions: string[]
  /** Extract a template's parameter schema, when supported */
  extractParams?(filePath: string): ParamsSchema
  /** Render an email by filename and params */
  render(dir: string, filename: string, params: Record<string, unknown>): Promise<RenderResult>
  /** Scan directory for template files */
  scan(dir: string): FileNode[]
}

/** A single param's schema extracted from the exported type */
export type ParamDef = {
  type: "string" | "number" | "boolean"
  default?: string | number | boolean
  description?: string
}

/** Map of param name → param definition */
export type ParamsSchema = Record<string, ParamDef>
