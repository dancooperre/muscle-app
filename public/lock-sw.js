/* The workout on the lock screen (Android). src/lib/lockcard.ts sends the steps when the phone is locked. From then on this file
   goes to the next set by itself, so it works at once, offline, and also when Android closed the app.
   Every tap is kept in this phone's own database until the app opens and logs it. Nothing is sent anywhere. */
const LOCK_TAG = 'set'
const lockDb = (work) => new Promise((ok, no) => {
  const r = indexedDB.open('muscle-app-lock', 1)
  r.onupgradeneeded = () => r.result.createObjectStore('card')
  r.onerror = () => no(r.error)
  r.onsuccess = () => {
    const tx = r.result.transaction('card', 'readwrite'), out = work(tx.objectStore('card'))
    tx.oncomplete = () => { r.result.close(); ok(out.result) }
    tx.onabort = tx.onerror = () => { r.result.close(); no(tx.error) }
  }
})
const readLock = () => lockDb((s) => s.get('now'))
const saveLock = (c) => lockDb((s) => s.put(c, 'now'))

const mmss = (sec) => `${Math.floor(sec / 60)}:${String(sec % 60).padStart(2, '0')}`

/** What the card says. Plain, so the tests can read it. `rested`: the rest just ended. */
function lockView(c, now, rested) {
  const s = c.steps[c.i], did = c.did ? `${c.did} ` : ''
  if (!s) return { title: 'All sets done', body: `${did}Open the app to finish your workout.`, actions: [] }
  if (s.open) return { title: s.title, body: `${did}Open the app for this one.`, actions: [] }
  const o = s.opts[c.at], left = Math.ceil((c.restEnds - now) / 1000)
  const body = rested ? `Rest is over. Go: ${o.say}` : left > 0 ? `${did}Rest ${mmss(left)}, then ${o.say}` : `${did}${o.say}`
  const next = s.opts[(c.at + 1) % s.opts.length]
  return { title: s.title, body, actions: [{ action: 'done', title: 'Done, next' }, s.opts.length > 1 ? { action: 'up', title: `${c.at + 1 < s.opts.length ? 'Go to' : 'Back to'} ${next.t}` } : { action: 'skip', title: 'Skip' }] }
}
/** One tap. Gives back the new card, or undefined when the tap was for a set that is already behind them. */
function lockStep(c, action, id, now) {
  const s = c.steps[c.i]
  if (!s || s.open || s.id !== id) return undefined
  if (action === 'up') return { ...c, at: (c.at + 1) % s.opts.length }
  if (action !== 'done' && action !== 'skip') return undefined
  const o = s.opts[c.at], n = c.steps[c.i + 1]
  // a weight they changed stays for the next sets of the same exercise, as in the app
  const carry = action === 'done' && s.same ? { ...c.carry, [s.same]: o.kg } : c.carry
  const kept = n && n.same && carry[n.same] !== undefined ? n.opts.findIndex((x) => x.kg === carry[n.same]) : -1
  return {
    ...c, i: c.i + 1, at: Math.max(0, kept), carry, did: action === 'done' ? `Logged ${o.say}.` : 'Skipped.',
    restEnds: action === 'done' && n && s.rest ? now + s.rest * 1000 : 0,
    taps: [...c.taps, { id: s.id, act: action, reps: o.reps, kg: o.kg, at: now }],
  }
}
async function showLock(c, rested) {
  const v = lockView(c, Date.now(), rested), s = c.steps[c.i]
  await self.registration.showNotification(v.title, {
    body: v.body, actions: v.actions, icon: 'logo-v2-192.png', badge: 'logo-v2-192.png', tag: LOCK_TAG, requireInteraction: true,
    ...(rested ? { renotify: true, silent: false, vibrate: [250, 100, 250] } : { silent: true }), data: { page: 'workout', id: s && s.id },
  })
}
/** Says when the rest is over. Android may stop us while the phone sleeps. Then it stays quiet, never late. */
async function waitRest(c) {
  const ms = c.restEnds - Date.now()
  if (!c.sound || ms <= 0 || ms > 240000) return
  await new Promise((ok) => setTimeout(ok, ms))
  if (Date.now() - c.restEnds > 5000) return
  const now = await readLock()
  if (now && now.out === c.out && now.i === c.i && now.restEnds === c.restEnds) await showLock(now, true)
}
// one tap at a time, so two quick ones never read the same card
let lockLine = Promise.resolve()
const inLine = (work) => { const p = lockLine.then(work); lockLine = p.catch(() => undefined); return p }

async function lockTap(id, action) {
  const c = await inLine(async () => {
    const was = await readLock(), next = was && lockStep(was, action, id, Date.now())
    if (!next) return undefined
    await saveLock(next)
    await showLock(next)
    return next
  })
  if (c && action !== 'up') await waitRest(c)
}
self.addEventListener('message', (e) => {
  if (e.data && e.data.type === 'lock-gone') {
    e.waitUntil(inLine(async () => {
      const c = await readLock()
      if (c && !c.taps.length) await lockDb((s) => s.delete('now')) // a tap from this very moment is kept for the next look
      for (const n of await self.registration.getNotifications({ tag: LOCK_TAG })) n.close()
    }))
    return
  }
  if (!e.data || e.data.type !== 'lock-card') return
  e.waitUntil((async () => {
    await inLine(async () => { await saveLock(e.data.card); await showLock(e.data.card) })
    await waitRest(e.data.card)
  })())
})
self.addEventListener('notificationclick', (e) => {
  // a tap on the card itself opens the app (push-sw.js)
  if (e.notification.tag === LOCK_TAG && e.action) e.waitUntil(lockTap(e.notification.data.id, e.action))
})
