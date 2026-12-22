import react from "@vitejs/plugin-react";
import { defineConfig } from "vite";

export default defineConfig({
  plugins: [react()],
  build: {
    // The page's policy allows no data: addresses, so the font has to stay a file.
    assetsInlineLimit: 0,
    modulePreload: { polyfill: false },
  },
  server: {
    // `npm run dashboard` serves the saved runs there.
    proxy: { "/api": "http://127.0.0.1:4311" },
  },
});
