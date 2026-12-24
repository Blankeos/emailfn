export type FileNode = {
  name: string
  type: "file" | "folder"
  path: string
  /** Set on files, e.g. `.ts`. */
  extension?: string
  children?: FileNode[]
}

export type ScalarType = "string" | "number" | "boolean"

/** What a list holds: plain values, or objects with scalar fields. */
export type ListItemDef =
  | { type: ScalarType; options?: (string | number)[] }
  | { type: "object"; fields: ParamsSchema }

export type ParamDef = {
  type: ScalarType | "list"
  default?: string | number | boolean | unknown[]
  example?: string | number | boolean | unknown[]
  description?: string
  /** Set when `type` is "list". */
  item?: ListItemDef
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
  /** Only set when the template exports them. */
  subject?: string
  text?: string
  /** Why `subject` or `text` could not be rendered, while the HTML could. */
  errors?: { subject?: string; text?: string }
  error?: string
}
