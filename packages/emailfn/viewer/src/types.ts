export type FileNode = {
  name: string
  type: "file" | "folder"
  path: string
  children?: FileNode[]
}

export type ParamDef = {
  type: "string" | "number" | "boolean"
  default?: string | number | boolean
  example?: string | number | boolean
  description?: string
  /** Allowed values, for unions of literals. */
  options?: (string | number)[]
  optional?: boolean
}

export type ParamsSchema = Record<string, ParamDef>

export type ServerInfo = {
  adapter: string
  extensions: string[]
  canCreateTemplates: boolean
  starters: { id: string; label: string; description: string }[]
}

export type RenderResponse = {
  html?: string
  contentType?: string
  error?: string
}
