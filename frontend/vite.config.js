import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";

export default defineConfig({
  plugins: [react()],
  server: {
    // Dev proxy so the frontend talks to the backend during `vite dev`
    proxy: {
      "/api":    "http://localhost:5000",
      "/health": "http://localhost:5000",
    },
  },
});
