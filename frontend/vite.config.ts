import { fileURLToPath, URL } from 'node:url'

import tailwindcss from '@tailwindcss/vite'
import react from '@vitejs/plugin-react'
import { defineConfig } from 'vite'

export default defineConfig({
  plugins: [react(), tailwindcss()],
  resolve: {
    alias: {
      '@': fileURLToPath(new URL('./src', import.meta.url)),
    },
  },
  server: {
    port: 7000,
    // Without this Vite silently moves to the next free port when 7000 is busy, and the
    // backend's CORS list only names 7000 — so the page loads but every API call is
    // blocked, which looks like a broken app rather than a busy port. Fail loudly instead.
    strictPort: true,
  },
  build: {
    // Fonts stay files: the site's Content-Security-Policy allows fonts from 'self' only, so a small one inlined as
    // data: (Vite inlines anything under 4 kB) is refused by the browser in production.
    assetsInlineLimit: (file) => (file.endsWith('.woff2') || file.endsWith('.woff') ? false : undefined),
  },
})
