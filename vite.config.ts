/// <reference types="vitest" />
import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import { VitePWA } from 'vite-plugin-pwa'

export default defineConfig({
  server: {
    port: 3000,
    proxy: {
      '/.netlify/functions': {
        target: 'http://localhost:8888',
        changeOrigin: true,
      },
    },
  },
  plugins: [
    react(),
    VitePWA({
      registerType: 'prompt',
      workbox: {
        clientsClaim: true,
        cleanupOutdatedCaches: true,
      },
      includeAssets: ['favicon.svg', 'icons/*.png', 'manifest.webmanifest'],
      // El manifest es public/manifest.webmanifest (enlazado en index.html). Si el
      // plugin genera otro, pisa a ese en dist/.
      manifest: false,
    })
  ],
  test: {
    globals: true,
    environment: 'jsdom',
    setupFiles: ['./tests/setup.ts'],
    // Los .cjs de netlify/functions son pruebas para Node, no para Vitest.
    // e2e/ son specs de Playwright (otro runner), no de Vitest.
    // Los worktrees de agentes contienen una copia entera del repo: sin
    // excluirlos, Vitest duplica toda la suite y además recoge los specs de
    // Playwright de su e2e/ (el patrón 'e2e/**' solo casa en la raíz).
    exclude: ['**/node_modules/**', '**/dist/**', 'netlify/**', 'e2e/**', '**/.claude/worktrees/**'],
  },
})
