import tailwindcss from "@tailwindcss/vite"
import { defineConfig } from "vite"
import solidPlugin from "vite-plugin-solid"
import solidSvg from "vite-plugin-solid-svg"

export default defineConfig({
  plugins: [solidPlugin(), tailwindcss(), solidSvg()],
  // Kobalte resolves its own copy of Solid otherwise, and misses every update.
  resolve: { dedupe: ["solid-js"] },
  server: {
    proxy: {
      "/api": "http://localhost:3333",
      "/emails": "http://localhost:3333",
    },
  },
  build: {
    outDir: "../dist",
    emptyOutDir: true,
    // rollupOptions: {
    //   input: {
    //     main: "./viewer/index.html",
    //   },
    //   output: {
    //     format: "esm",
    //     entryFileNames: "[name].js",
    //     chunkFileNames: "[name]-[hash].js",
    //     assetFileNames: "assets/[name][extname]",
    //   },
    // },
  },
})
