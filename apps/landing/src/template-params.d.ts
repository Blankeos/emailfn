declare module "virtual:template-params" {
  import type { ParamsSchema } from "@emailfn/viewer/types"

  const params: Record<string, ParamsSchema>
  export default params
}

declare module "virtual:live-preview/welcome.ts" {
  export { default } from "@/../content/templates/welcome"
  /** What the template says right now. Change one and call the template again. */
  export const words: { heading: string; button: string }
}

declare module "virtual:live-preview/code" {
  export type Token = { text: string; color?: string; word?: "heading" | "button" }
  export const lines: Token[][]
}
