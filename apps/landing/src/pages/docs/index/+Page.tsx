import { createEffect } from "solid-js"
import { navigate } from "vike/client/router"
import { useMetadata } from "vike-metadata-solid"
import getTitle from "@/utils/get-title"
import { veliteRoute } from "@/velite-route.gen"

export default function Page() {
  useMetadata({
    title: getTitle("Documentation"),
  })

  createEffect(() => {
    navigate(veliteRoute("/docs/overview/introduction"))
  })

  return <>Not visitable</>
}
