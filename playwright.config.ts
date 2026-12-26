import { defineConfig, devices } from '@playwright/test'

// Phone tests. Run `npm run build`, then `npm run e2e`. iPhones need WebKit (`npx playwright install webkit`).
// Without it, set NO_WEBKIT=1 to use the iPhone screen sizes in Chromium.
const iphone = process.env.NO_WEBKIT ? ({ browserName: 'chromium' } as const) : ({ browserName: 'webkit' } as const)

// The full Chromium: the small headless one that Playwright picks by itself can not show notifications (the lock screen test needs them).
const android = { channel: 'chromium' } as const

export default defineConfig({
  testDir: 'e2e',
  fullyParallel: true,
  retries: process.env.CI ? 1 : 0,
  reporter: process.env.CI ? [['list'], ['github']] : 'list',
  use: { baseURL: 'http://localhost:4173', trace: 'retain-on-failure' },
  webServer: { command: 'npx vite preview --port 4173 --strictPort', url: 'http://localhost:4173', reuseExistingServer: !process.env.CI },
  projects: [
    { name: 'iPhone SE', use: { ...devices['iPhone SE'], ...iphone } },
    { name: 'iPhone 15 Pro', use: { ...devices['iPhone 15 Pro'], ...iphone } },
    { name: 'Pixel 7', use: { ...devices['Pixel 7'], ...android } },
    { name: 'Galaxy S24', use: { ...devices['Galaxy S24'], ...android } },
    { name: 'Small Android', use: { ...devices['Pixel 7'], ...android, viewport: { width: 360, height: 640 }, screen: { width: 360, height: 640 } } },
  ],
})
