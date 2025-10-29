import tailwindcss from "@tailwindcss/vite"
import vikeSolid from "vike-solid/vite"
import vike from "vike/plugin"
import { defineConfig } from "vite"
import tsConfigPaths from "vite-tsconfig-paths"

export default defineConfig({
  plugins: [tsConfigPaths(), vike(), vikeSolid(), tailwindcss()],
  server: { port: 3000 },
  preview: { port: 3000 },
  envPrefix: ["PUBLIC_"],
})
