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
/* The card for today on Android (see src/lib/glance.ts). The phone may wake us once a day, so it starts the new day by itself. */
const readCard = (date) => new Promise((ok) => {
  const r = indexedDB.open('muscle-app-today', 1)
  r.onupgradeneeded = () => r.result.createObjectStore('cards')
  r.onerror = () => ok(undefined)
  r.onsuccess = () => {
    const q = r.result.transaction('cards').objectStore('cards').get(date)
    q.onsuccess = () => { r.result.close(); ok(q.result) }
    q.onerror = () => { r.result.close(); ok(undefined) }
  }
})
self.addEventListener('periodicsync', (e) => {
  if (e.tag !== 'today') return
  e.waitUntil((async () => {
    const d = new Date(), date = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`
    const card = await readCard(date)
    if (card) await self.registration.showNotification(card.title, { body: card.body, icon: 'logo-v2-192.png', badge: 'logo-v2-192.png', tag: 'today', silent: true, data: { page: 'plan' }, actions: [{ action: 'eat', title: 'Log food' }, { action: 'workout', title: 'Workout' }] })
  })())
})
self.addEventListener('notificationclick', (e) => {
  if (e.notification.tag === 'set' && e.action) return // the buttons of the workout card: lock-sw.js
  e.notification.close()
  const page = e.action || (e.notification.data && e.notification.data.page) || 'plan'
  const url = new URL(`./#/${page}`, self.registration.scope).href
  e.waitUntil((async () => {
    const open = (await self.clients.matchAll({ type: 'window', includeUncontrolled: true })).find((c) => c.url.startsWith(self.registration.scope))
    if (!open) return self.clients.openWindow(url)
    await open.focus()
    // only the part after # changes, so a running workout is not reloaded
    return open.navigate(url).catch(() => undefined)
  })())
})
