import { resolve } from "node:path";
import { defineConfig } from "vite";

const host = process.env.TAURI_DEV_HOST;

// This folder holds the whole frontend: HTML here, CSS in ./styles, TypeScript in ./ts.
// The Rust backend lives in ../backend; the build output goes to ../dist.
export default defineConfig({
  root: import.meta.dirname,
  clearScreen: false,
  server: {
    port: 1420,
    strictPort: true,
    host: host || false,
    watch: {
      ignored: ["**/backend/**"]
    }
  },
  build: {
    outDir: resolve(import.meta.dirname, "../dist"),
    emptyOutDir: true,
    target: "es2022",
    chunkSizeWarningLimit: 4096,
    rollupOptions: {
      input: {
        main: resolve(import.meta.dirname, "index.html"),
        settings: resolve(import.meta.dirname, "settings.html")
      }
    }
  }
});
