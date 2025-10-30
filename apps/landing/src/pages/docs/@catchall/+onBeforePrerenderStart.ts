import { docs } from "@/../.velite"

export { onBeforePrerenderStart }

function onBeforePrerenderStart() {
  return [
    "/docs",
    ...docs.map((doc) => `/docs/${doc.slugAsParams}`),
  ]
}
