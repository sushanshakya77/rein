import { readFileSync } from "node:fs"
import { resolve } from "node:path"
import react from "@vitejs/plugin-react"
import tailwindcss from "@tailwindcss/vite"
import { defineConfig, type Plugin } from "vite"
import { VitePWA } from "vite-plugin-pwa"

// the remote is useless offline, and a caching service worker kept phones on stale builds (old icon, no logo);
// selfDestroying ships a worker that unregisters itself and clears those caches on the next visit
const pwa = VitePWA({
  registerType: "autoUpdate",
  selfDestroying: true,
  includeAssets: ["favicon.svg", "favicon.ico", "apple-touch-icon.png"],
  manifest: {
    name: "Rein",
    short_name: "Rein",
    start_url: "/",
    scope: "/",
    display: "standalone",
    orientation: "any",
    background_color: "#141414",
    theme_color: "#141414",
    icons: [
      { src: "/icon-192.png", sizes: "192x192", type: "image/png", purpose: "any" },
      { src: "/icon-512.png", sizes: "512x512", type: "image/png", purpose: "any" },
      { src: "/maskable-512.png", sizes: "512x512", type: "image/png", purpose: "maskable" },
    ],
  },
})

// iOS fetches the Home Screen icon outside Safari's trust settings, so with the mkcert certificate the fetch
// fails and it draws a letter instead; inlining the icon means there is nothing to fetch
const inlineTouchIcon: Plugin = {
  name: "inline-touch-icon",
  transformIndexHtml: (html) => {
    const icon = readFileSync(resolve(__dirname, "public/apple-touch-icon.png")).toString("base64")
    return html.replace('href="/apple-touch-icon.png"', `href="data:image/png;base64,${icon}"`)
  },
}

export default defineConfig(({ mode }) => ({
  plugins: [react(), tailwindcss(), mode === "pwa" && pwa, mode === "pwa" && inlineTouchIcon],
  resolve: { alias: { "@": resolve(__dirname, "src") } },
  build: {
    outDir: mode === "native" ? "dist-native" : "dist-pwa",
    emptyOutDir: true,
    // the PWA build also carries the phone setup page, which the Mac serves over plain HTTP
    rollupOptions: mode === "pwa" ? { input: { main: resolve(__dirname, "index.html"), setup: resolve(__dirname, "setup.html") } } : undefined,
  },
}))
