import "./app.css"
import { ThemeContextProvider } from "./contexts/theme.context"
import Home from "./routes/home"

export default function App() {
  return (
    <ThemeContextProvider>
      <Home />
    </ThemeContextProvider>
  )
}
