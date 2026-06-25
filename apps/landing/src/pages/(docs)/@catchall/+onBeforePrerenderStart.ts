import { veliteRoutes } from "@/velite-route.gen"

export function onBeforePrerenderStart() {
  return veliteRoutes.filter((route) => {
    // Skip root, templates, and template detail pages — they have their own prerenders
    if (route === "/" || route === "/templates") return false
    if (route.startsWith("/templates/")) return false
    return true
  })
}
