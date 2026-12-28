import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";
import path from "path";

export default defineConfig({
  plugins: [react()],
  resolve: {
    alias: {
      "@": path.resolve(__dirname, "./src"),
    },
  },
  server: {
    port: 5173,
    strictPort: true,
    // Bind all interfaces so the dev server is reachable from remote/preview
    // browsers and LAN devices, not only localhost.
    host: "0.0.0.0",
    allowedHosts: true,
    // Proxy API calls to the backend API so the browser only needs relative URLs.
    proxy: {
      "/api": {
        target: "http://127.0.0.1:8801",
        changeOrigin: true,
      },
      "/health": {
        target: "http://127.0.0.1:8801",
        changeOrigin: true,
      },
    },
  },
  clearScreen: false,
});
