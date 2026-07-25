import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";
import { VitePWA } from "vite-plugin-pwa";

const ENGINE_ORIGIN = process.env.ENGINE_ORIGIN ?? "http://localhost:8787";

export default defineConfig({
  plugins: [
    react(),
    VitePWA({
      registerType: "autoUpdate",
      // Precache only the app shell. API/WS/preview traffic is intentionally
      // never cached — this app is inherently non-functional without a live
      // connection to the engine, so pretending offline support would be
      // misleading rather than useful.
      workbox: {
        navigateFallbackDenylist: [/^\/api\//, /^\/ws\//, /^\/preview\//],
      },
      manifest: {
        name: "Vibe Coding",
        short_name: "Vibe Coding",
        description: "Chat with Claude to build and live-preview web apps, powered by your own subscription.",
        start_url: "/",
        display: "standalone",
        background_color: "#0b0b12",
        theme_color: "#4f46e5",
        icons: [
          { src: "/icons/icon-192.png", sizes: "192x192", type: "image/png" },
          { src: "/icons/icon-512.png", sizes: "512x512", type: "image/png" },
          { src: "/icons/icon-maskable-512.png", sizes: "512x512", type: "image/png", purpose: "maskable" },
        ],
      },
    }),
  ],
  server: {
    proxy: {
      "/api": { target: ENGINE_ORIGIN, changeOrigin: true },
      "/ws": { target: ENGINE_ORIGIN, ws: true, changeOrigin: true },
      "/preview": { target: ENGINE_ORIGIN, ws: true, changeOrigin: true },
    },
  },
});
