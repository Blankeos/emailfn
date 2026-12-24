export type FileNode = {
  name: string
  path: string
  type: "file" | "folder"
  /** Set on files, e.g. `.ts`. */
  extension?: string
  children?: FileNode[]
}

export type AdapterName =
  | "ts"
  | "rust"
  | "dart"
  | "go"
  | "ruby"
  | "python"
  | "java"
  | "csharp"
  | "php"
  | "blood"

export type RenderResult = {
  html: string
  /** Content type override, e.g. "text/plain" for plaintext fallbacks */
  contentType?: string
  /** From the template's optional `subject` export. */
  subject?: string
  /** The plain-text version, from the template's optional `text` export. */
  text?: string
  /** What those exports threw. They never stop the HTML from rendering. */
  errors?: { subject?: unknown; text?: unknown }
}

export interface EmailAdapter {
  name: AdapterName
  /** File extensions this adapter handles */
  extensions: string[]
  /** Extract a template's parameter schema, when supported */
  extractParams?(filePath: string): ParamsSchema | Promise<ParamsSchema>
  /** Render an email by filename and params */
  render(dir: string, filename: string, params: Record<string, unknown>): Promise<RenderResult>
  /** Scan directory for template files */
  scan(dir: string): FileNode[]
  /** Local source files read by renders so far, so the server can watch ones outside the dir. */
  loadedFiles?(): Iterable<string>
}

export type ScalarType = "string" | "number" | "boolean"

/** What a list holds: plain values, or objects with scalar fields. */
export type ListItemDef =
  | { type: ScalarType; options?: (string | number)[] }
  | { type: "object"; fields: ParamsSchema }

/** A single param's schema extracted from the exported type */
export type ParamDef = {
  type: ScalarType | "list"
  /** Runtime fallback. Only set when the language/template makes the param optional. */
  default?: string | number | boolean | unknown[]
  /** UI seed value. Does not imply the param is optional and is not applied at render time. */
  example?: string | number | boolean | unknown[]
  description?: string
  /** Set when `type` is "list". */
  item?: ListItemDef
  /** Allowed values, when the type is a union of literals (`"card" | "plain"`). */
  options?: (string | number)[]
  /** True when the template handles a missing value itself, e.g. `name?: string` or `= None`. */
  optional?: boolean
}

/** Map of param name → param definition */
export type ParamsSchema = Record<string, ParamDef>
