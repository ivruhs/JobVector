import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";

export default defineConfig({
  plugins: [react()],
  server: {
    port: 5173,
    // Same-origin in development too, so the session cookie behaves as in production.
    proxy: { "/api": { target: "http://localhost:8000", changeOrigin: true } },
  },
});
