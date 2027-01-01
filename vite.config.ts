import { execSync } from 'node:child_process'
import { copyFileSync, existsSync, mkdirSync, statSync } from 'node:fs'
import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'
import { VitePWA } from 'vite-plugin-pwa'
import { defineConfig } from 'vitest/config'

// The site is served from a subfolder on GitHub Pages with hash routing, so every path is relative.

/** The version people see in Settings: the commit this build was made from, and its date. */
const version = (() => {
  try {
    const [id, at] = execSync('git log -1 --format=%h,%ct', { stdio: ['ignore', 'pipe', 'ignore'] }).toString().trim().split(',')
    return { id, at: Number(at) }
  } catch { return { id: 'dev', at: 0 } }
})()

/** The label reader is served from our own site, never from a CDN. Its files are copied from node_modules, so they are not in git. */
const OCR = [
  ...['tesseract-core-lstm.wasm.js', 'tesseract-core-simd-lstm.wasm.js', 'tesseract-core-relaxedsimd-lstm.wasm.js'].map((f) => `tesseract.js-core/${f}`),
  'tesseract.js/dist/worker.min.js', '@tesseract.js-data/eng/4.0.0_best_int/eng.traineddata.gz',
]
mkdirSync('public/ocr', { recursive: true })
for (const f of OCR) {
  const from = `node_modules/${f}`, to = `public/ocr/${f.split('/').pop()}`
  if (existsSync(from) && !(existsSync(to) && statSync(to).size === statSync(from).size)) copyFileSync(from, to)
}

/** The form checker, also from our own site. */
const POSE = ['vision_wasm_internal.js', 'vision_wasm_internal.wasm']
for (const f of POSE) {
  const from = `node_modules/@mediapipe/tasks-vision/wasm/${f}`, to = `public/pose/${f}`
  if (existsSync(from) && !(existsSync(to) && statSync(to).size === statSync(from).size)) copyFileSync(from, to)
}
const COUNTS = 'https://odml.pa.googleapis.com/v1/log'

export default defineConfig({
  optimizeDeps: { exclude: ['@mediapipe/tasks-vision'] }, // so the plugin below sees it in development too
  define: { __APP_VERSION__: JSON.stringify(version) },
  base: './',
  build: process.env.VITE_SIMPLE ? { rolldownOptions: { output: { codeSplitting: false } } } : {}, // the test version is one file (tools/simple-preview.cjs)
  worker: { format: 'es' },
  plugins: [
    react(),
    tailwindcss(),
    // the form checker would send usage counts to its maker. Nothing about people leaves the phone, so the address is taken out.
    { name: 'no-usage-counts', enforce: 'pre', transform(code, id) {
      if (!id.includes('@mediapipe/tasks-vision') || !/\.m?js/.test(id)) return
      if (!code.includes(COUNTS)) this.error('The form checker changed. Find out where it sends its usage counts now, and take that out.')
      return { code: code.replaceAll(COUNTS, 'data:,'), map: null }
    } },
    // never kept offline, so the app can ask the site which version is the newest
    { name: 'version-file', generateBundle() { this.emitFile({ type: 'asset', fileName: 'version.json', source: JSON.stringify(version) }) } },
    process.env.VITE_SIMPLE ? undefined : VitePWA({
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
        background_color: '#08080a',
        theme_color: '#08080a',
        // hold the app icon on Android. It shows the first three, and each can be dragged onto the home screen
        shortcuts: [
          { name: 'Log a meal', short_name: 'Meal', url: './#/meal', icons: [{ src: 'shortcut-meal.png', sizes: '192x192', type: 'image/png' }] },
          { name: 'My shake', short_name: 'Shake', url: './#/eat', icons: [{ src: 'shortcut-shake.png', sizes: '192x192', type: 'image/png' }] },
          { name: 'Start workout', short_name: 'Workout', url: './#/workout?go=1', icons: [{ src: 'shortcut-workout.png', sizes: '192x192', type: 'image/png' }] },
        ],
        icons: [
          { src: 'logo-v2-192.png', sizes: '192x192', type: 'image/png' },
          { src: 'logo-v2-512.png', sizes: '512x512', type: 'image/png' },
          { src: 'logo-v2-maskable-512.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' },
        ],
      },
      workbox: {
        // reminders while the app is closed
        importScripts: ['push-sw.js', 'lock-sw.js'],
        globPatterns: ['**/*.{js,css,html,svg,png,jpg,woff2,woff}', 'demos/*.webp'],
        globIgnores: ['splash/**', 'ocr/**', 'reader/**', 'pose/**', 'assets/ort-*', 'badges/years-*', 'badges/holiday-*', 'badges/weeks-[1-9][0-9][0-9]*', 'badges/bests-[1-9][0-9][0-9]*', 'badges/workouts-[1-9][0-9][0-9][0-9]*'], // iPhones fetch the one they need when the app is installed
        ignoreURLParametersMatching: [/^utm_/, /^v$/],
        navigateFallback: 'index.html',
        cleanupOutdatedCaches: true,
        // the barcode reader and what runs the label reader are big, so they are only kept once someone has used them
        runtimeCaching: [
          // the label reader is big, so it is only kept once someone has used it
          { urlPattern: /\/(?:ocr|reader)\//, handler: 'CacheFirst', options: { cacheName: 'label-reader-2', expiration: { maxEntries: 10 } } },
          // so is the form checker
          { urlPattern: /\/pose\//, handler: 'CacheFirst', options: { cacheName: 'form-checker', expiration: { maxEntries: 4 } } },
          // badges for later years are kept once they have been seen
          { urlPattern: /\/badges\/.+\.svg/, handler: 'CacheFirst', options: { cacheName: 'badges', expiration: { maxEntries: 120 }, cacheableResponse: { statuses: [200] } } },
          { urlPattern: /\.wasm$/, handler: 'CacheFirst', options: { cacheName: 'barcode-reader', expiration: { maxEntries: 4 } } },
          // meal pictures are kept once they have been seen
          { urlPattern: /\/meals\/.+\.webp/, handler: 'CacheFirst', options: { cacheName: 'meal-pictures', expiration: { maxEntries: 400 }, cacheableResponse: { statuses: [200] } } },
          // exercise clips are kept once they have been seen, so they also play at a gym with no signal
          { urlPattern: /\/demos\/.+\.(mp4|webm|webp)/, handler: 'CacheFirst', options: { cacheName: 'exercise-clips', expiration: { maxEntries: 300 }, cacheableResponse: { statuses: [200] } } },
        ],
      },
    }),
  ],
  server: { host: true },
  test: { environment: 'node', include: ['src/**/*.test.ts', 'server/**/*.test.ts'] },
})
