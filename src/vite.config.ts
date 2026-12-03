import { resolve } from "node:path";
import { defineConfig } from "vite";

const host = process.env.TAURI_DEV_HOST;

// Frontend: ./frontend (HTML), ./frontend/styles (CSS), ./frontend/ts (TypeScript). Rust backend: ./backend.
export default defineConfig({
  root: resolve(import.meta.dirname, "frontend"),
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
    outDir: resolve(import.meta.dirname, "dist"),
    emptyOutDir: true,
    target: "es2022",
    chunkSizeWarningLimit: 4096,
    rollupOptions: {
      input: {
        main: resolve(import.meta.dirname, "frontend/index.html"),
        settings: resolve(import.meta.dirname, "frontend/settings.html")
      }
    }
  }
});
