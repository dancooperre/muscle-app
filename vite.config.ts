import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'
import { VitePWA } from 'vite-plugin-pwa'
import { defineConfig } from 'vitest/config'

// The site is served from a subfolder on GitHub Pages with hash routing, so every path is relative.
export default defineConfig({
  base: './',
  plugins: [
    react(),
    tailwindcss(),
    VitePWA({
      registerType: 'autoUpdate',
      injectRegister: false,
      includeAssets: ['icon.svg', 'apple-touch-icon-v2.png', 'favicon-v2-32.png', 'logo-v2.jpg'],
      manifest: {
        id: './',
        name: 'Muscle App',
        short_name: 'Muscle',
        description: 'Plan workouts and eating to gain muscle. All your data stays on your phone.',
        start_url: './',
        scope: './',
        display: 'standalone',
        orientation: 'portrait',
        background_color: '#08080a',
        theme_color: '#08080a',
        icons: [
          { src: 'logo-v2-192.png', sizes: '192x192', type: 'image/png' },
          { src: 'logo-v2-512.png', sizes: '512x512', type: 'image/png' },
          { src: 'logo-v2-maskable-512.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' },
        ],
      },
      workbox: {
        globPatterns: ['**/*.{js,css,html,svg,png,jpg,woff2,woff}'],
        navigateFallback: 'index.html',
        cleanupOutdatedCaches: true,
      },
    }),
  ],
  server: { host: true },
  test: { environment: 'node', include: ['src/**/*.test.ts'] },
})
