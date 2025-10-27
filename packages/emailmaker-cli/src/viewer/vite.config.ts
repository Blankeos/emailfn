import { defineConfig } from "vite";
import solidPlugin from "vite-plugin-solid";

export default defineConfig({
  plugins: [solidPlugin()],
  server: {
    proxy: {
      "/api": "http://localhost:3333",
      "/emails": "http://localhost:3333",
    },
  },
  build: {
    outDir: "../../dist",
    emptyOutDir: false,
    rollupOptions: {
      output: {
        format: "esm",
        entryFileNames: "client/[name].js",
        chunkFileNames: "client/[name]-[hash].js",
        assetFileNames: "assets/[name][extname]",
      },
    },
  },
});
