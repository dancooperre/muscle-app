import type { FoodDay } from './food'
import { installInfo } from './pwa'
import { streakTitle, type Streak } from './streak'

/**
 * Progress outside the app. A web app can not make a real widget on iPhone or Android, so we use what phones do allow:
 * a number on the app icon (iPhone) and a quiet card in the notifications (Android). Both are made on the phone and nothing is sent.
 */
export interface Row { label: string; done: boolean; workout?: boolean }
/** What there is to tick off on one day: the workout, the meals and the shake. */
export function dayRows(day: { focus: string; label?: string; done?: boolean }, food: FoodDay | undefined, meals: readonly { id: string; name: string }[]): Row[] {
  return [
    ...(day.focus === 'Rest' ? [] : [{ label: day.label ?? `${day.focus} workout`, done: !!day.done, workout: true }]),
    ...meals.map((m) => ({ label: m.name.toLowerCase(), done: !!food?.meals[m.id] })),
    { label: 'shake', done: !!food?.log.some((x) => x.kind === 'shake') },
  ]
}
export interface GlanceCard { title: string; body: string }
/** No calories, weights or names, because others can see a phone lying on a table. */
export function cardFor(rows: Row[], streak?: Pick<Streak, 'now'>): GlanceCard {
  const left = rows.filter((r) => !r.done), title = streak?.now ? streakTitle(streak.now) : 'Today'
  return { title, body: left.length ? `${rows.length - left.length} of ${rows.length} done. Left today: ${left.map((r) => r.label).join(', ')}.` : 'All done for today. Nice work.' }
}

type BadgeNav = Navigator & { setAppBadge?: (n?: number) => Promise<void>; clearAppBadge?: () => Promise<void> }
type SyncReg = ServiceWorkerRegistration & { periodicSync?: { register: (tag: string, o: { minInterval: number }) => Promise<void>; unregister: (tag: string) => Promise<void> } }
const DB = 'muscle-app-today', TAG = 'today'
const reg = async () => (await navigator.serviceWorker?.getRegistration()) as SyncReg | undefined
const allowed = () => typeof Notification !== 'undefined' && Notification.permission === 'granted'

/** What this phone can show. `install`: it has to be on the home screen first. */
export type GlanceKind = 'card' | 'number' | 'install' | 'none'
export function glanceKind(): GlanceKind {
  const { ios, android, standalone } = installInfo()
  if (android) return 'Notification' in window && 'serviceWorker' in navigator ? 'card' : 'none'
  if (ios && !standalone) return 'install'
  return 'setAppBadge' in navigator && 'Notification' in window ? 'number' : 'none'
}
/** Only from a tap, because the phone asks for permission. */
export async function allowGlance(): Promise<boolean> {
  try {
    if ((await Notification.requestPermission()) !== 'granted') return false
    // Android may let the card start each day by itself. When it does not, the card follows the next time the app opens.
    if (glanceKind() === 'card') await (await reg())?.periodicSync?.register(TAG, { minInterval: 12 * 3600_000 }).catch(() => undefined)
    return true
  } catch { return false }
}
/** The cards for the coming days, so the service worker has one when a new day starts. */
function saveCards(cards: Record<string, GlanceCard>): Promise<void> {
  return new Promise((ok, no) => {
    const r = indexedDB.open(DB, 1)
    r.onupgradeneeded = () => r.result.createObjectStore('cards')
    r.onerror = () => no(r.error)
    r.onsuccess = () => {
      const tx = r.result.transaction('cards', 'readwrite'), s = tx.objectStore('cards')
      s.clear()
      for (const [d, c] of Object.entries(cards)) s.put(c, d)
      tx.oncomplete = () => { r.result.close(); ok() }
      tx.onerror = () => { r.result.close(); no(tx.error) }
    }
  })
}
/** Show today. The same card is changed each time, without a sound. */
export async function showGlance(today: string, cards: Record<string, GlanceCard>, left: number): Promise<void> {
  if (!allowed()) return
  try {
    const kind = glanceKind(), nav = navigator as BadgeNav
    if (kind === 'number') await (left ? nav.setAppBadge?.(left) : nav.clearAppBadge?.())
    if (kind !== 'card' || !cards[today]) return
    await saveCards(cards)
    const { title, body } = cards[today]
    // the buttons are handled in public/push-sw.js, which draws the same card on a new day
    await (await reg())?.showNotification(title, { body, icon: 'logo-v2-192.png', badge: 'logo-v2-192.png', tag: TAG, silent: true, data: { page: 'plan' }, actions: [{ action: 'eat', title: 'Log food' }, { action: 'workout', title: 'Workout' }] } as NotificationOptions)
  } catch { /* the app itself shows the same */ }
}
export async function stopGlance(): Promise<void> {
  try {
    await (navigator as BadgeNav).clearAppBadge?.()
    const r = await reg()
    await r?.periodicSync?.unregister(TAG).catch(() => undefined)
    for (const n of (await r?.getNotifications({ tag: TAG })) ?? []) n.close()
  } catch { /* nothing to take away */ }
  try { indexedDB.deleteDatabase(DB) } catch { /* nothing saved */ }
}
