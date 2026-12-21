import { useParams } from "@solidjs/router"
import { onMount } from "solid-js"

export default function Template() {
  const params = useParams()
  const src = `/emails/${params.name}`

  onMount(() => {
    const ws = new WebSocket("ws://localhost:3333")
    ws.onmessage = (msg) => {
      if (msg.data === "reload") window.location.reload()
    }
  })

  return <iframe src={src} class="preview" title="Email preview" />
}
