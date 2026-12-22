/** Registers the offline service worker and asks the browser not to clear our data. */
export function registerSW(): void {
  if (typeof window === 'undefined') return
  if ('serviceWorker' in navigator && import.meta.env.PROD) {
    window.addEventListener('load', () => {
      navigator.serviceWorker.register('./sw.js', { scope: './' }).catch(() => { /* offline support is a bonus, never an error */ })
    })
  }
  // a new version replaced the files of the page that is still open: load the new page once (saved data is not touched)
  window.addEventListener('vite:preloadError', (e) => {
    try {
      if (Date.now() - Number(sessionStorage.getItem('muscle-reloaded') ?? 0) < 60_000) return
      sessionStorage.setItem('muscle-reloaded', String(Date.now()))
    } catch { return }
    e.preventDefault()
    window.location.reload()
  })
  // ask the browser to keep our data even when the phone is short on space
  try { void navigator.storage?.persist?.() } catch { /* not supported */ }
}

export interface InstallInfo { standalone: boolean; ios: boolean; android: boolean }
export function installInfo(): InstallInfo {
  const ua = typeof navigator === 'undefined' ? '' : navigator.userAgent
  const standalone = typeof window !== 'undefined' && (window.matchMedia?.('(display-mode: standalone)').matches || (navigator as Navigator & { standalone?: boolean }).standalone === true)
  return { standalone: !!standalone, ios: /iPad|iPhone|iPod/.test(ua) || (/Macintosh/.test(ua) && typeof document !== 'undefined' && 'ontouchend' in document), android: /Android/.test(ua) }
}
