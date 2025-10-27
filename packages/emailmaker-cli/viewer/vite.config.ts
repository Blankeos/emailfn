import tailwindcss from "@tailwindcss/vite";
import { defineConfig } from "vite";
import solidPlugin from "vite-plugin-solid";

export default defineConfig({
  plugins: [solidPlugin(), tailwindcss()],
  server: {
    proxy: {
      "/api": "http://localhost:3333",
      "/emails": "http://localhost:3333",
    },
  },
  build: {
    outDir: "../dist",
    emptyOutDir: false,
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
});
