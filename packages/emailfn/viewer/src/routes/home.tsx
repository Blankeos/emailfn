import { Toaster } from "solid-sonner"
import { httpApi } from "../api"
import { Viewer } from "../components/viewer"
import { useThemeContext } from "../contexts/theme.context"

export default function Home() {
  const { inferredTheme } = useThemeContext()
  return (
    <>
      <Viewer api={httpApi} />
      <Toaster position="bottom-center" theme={inferredTheme()} toastOptions={{ duration: 2500 }} />
    </>
  )
}
