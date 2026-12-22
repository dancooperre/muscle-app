/* Shows a reminder when the app is closed. The server only sends an id and words with empty places;
   the real text is read from this phone's own database (see src/lib/pushsync.ts). */
const readText = (id) => new Promise((ok) => {
  const r = indexedDB.open('muscle-app-reminders', 1)
  r.onupgradeneeded = () => r.result.createObjectStore('texts')
  r.onerror = () => ok(undefined)
  r.onsuccess = () => {
    try {
      const q = r.result.transaction('texts').objectStore('texts').get(id)
      q.onsuccess = () => { r.result.close(); ok(q.result) }
      q.onerror = () => { r.result.close(); ok(undefined) }
    } catch { r.result.close(); ok(undefined) }
  }
})
self.addEventListener('push', (e) => {
  e.waitUntil((async () => {
    let msg = {}
    try { msg = e.data.json() } catch { /* an empty push still has to show something */ }
    const mine = msg.id ? await readText(msg.id) : undefined
    const plain = String(msg.text || '').replace('{name}', 'there')
    const body = mine ? mine.text : plain && !plain.includes('{') ? plain : 'Open the app to see your plan for today.'
    await self.registration.showNotification('Muscle App', { body, icon: 'logo-v2-192.png', badge: 'logo-v2-192.png', tag: msg.id || 'reminder', data: { page: mine ? mine.page : 'plan' } })
  })())
})
self.addEventListener('notificationclick', (e) => {
  e.notification.close()
  const page = (e.notification.data && e.notification.data.page) || 'plan'
  const url = new URL(`./#/${page}`, self.registration.scope).href
  e.waitUntil((async () => {
    const open = (await self.clients.matchAll({ type: 'window', includeUncontrolled: true })).find((c) => c.url.startsWith(self.registration.scope))
    if (!open) return self.clients.openWindow(url)
    await open.focus()
    // only the part after # changes, so a running workout is not reloaded
    return open.navigate(url).catch(() => undefined)
  })())
})
