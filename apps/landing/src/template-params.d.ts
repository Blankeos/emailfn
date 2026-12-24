declare module "virtual:template-params" {
  import type { ParamsSchema } from "@emailfn/viewer/types"

  const params: Record<string, ParamsSchema>
  export default params
}

declare module "virtual:live-preview/welcome.ts" {
  export { default } from "@/../content/templates/welcome"
}

declare module "virtual:live-preview/code" {
  export const edit: { from: string; to: string }
  export const lines: { text: string; color?: string }[][]
}
