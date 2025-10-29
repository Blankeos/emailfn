import { IconMoon, IconSun } from "@/assets/icons"
import { ThemeContextProvider, useThemeContext } from "@/contexts/theme.context"
import getTitle from "@/utils/get-title"
import { createSignal, type FlowProps } from "solid-js"
import { useMetadata } from "vike-metadata-solid"

import "@/styles/app.css"

useMetadata.setGlobalDefaults({
  title: getTitle("EmailMaker"),
  description: "Develop and test email templates with hot reload and web interface.",
})

function ThemeToggle() {
  const { inferredTheme, toggleTheme } = useThemeContext()

  return (
    <button
      onClick={toggleTheme}
      class="p-2 rounded-md hover:bg-gray-100 dark:hover:bg-gray-800 transition-colors"
      aria-label="Toggle theme"
    >
      {inferredTheme() === "light" ? <IconSun class="w-5 h-5" /> : <IconMoon class="w-5 h-5" />}
    </button>
  )
}

export default function RootLayout(props: FlowProps) {
  return (
    <ThemeContextProvider>
      <div>
        <nav class="mb-8 flex items-center justify-between">
          <div>
            <a href="/" class="text-blue-600 dark:text-blue-400 hover:underline mr-4">
              Home
            </a>
            <a href="/docs" class="text-blue-600 dark:text-blue-400 hover:underline mr-4">
              Documentation
            </a>
            <a href="/templates" class="text-blue-600 dark:text-blue-400 hover:underline mr-4">
              Templates
            </a>
          </div>
          <ThemeToggle />
        </nav>
        {props.children}
      </div>
    </ThemeContextProvider>
  )
}

function Counter() {
  const [count, setCount] = createSignal(0)

  return (
    <button type="button" onClick={() => setCount((count) => count + 1)}>
      Root Counter {count()}
    </button>
  )
}
