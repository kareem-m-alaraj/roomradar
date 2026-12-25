import react from "@vitejs/plugin-react";
import { defineConfig } from "vite";

export default defineConfig({
  plugins: [react()],
  server: {
    // The browser only talks to Vite, which passes API calls on to the backend
    proxy: { "/api": "http://localhost:3001" },
  },
});
