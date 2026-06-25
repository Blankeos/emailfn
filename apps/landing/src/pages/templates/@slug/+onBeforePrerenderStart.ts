import { templates } from "@velite"

export function onBeforePrerenderStart() {
  return templates.map((t) => `/templates/${t.slugAsParams}`)
}
