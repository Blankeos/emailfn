export type FileNode = {
  name: string
  type: "file" | "folder"
  path: string
  children?: FileNode[]
}

export type ParamDef = {
  type: "string" | "number" | "boolean"
  default?: string | number | boolean
  description?: string
}

export type ParamsSchema = Record<string, ParamDef>
