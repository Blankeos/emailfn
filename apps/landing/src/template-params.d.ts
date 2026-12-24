declare module "virtual:template-params" {
  import type { ParamsSchema } from "@emailfn/viewer/types"

  const params: Record<string, ParamsSchema>
  export default params
}
