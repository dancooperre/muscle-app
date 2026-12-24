import type { Reminder } from './reminders'

/**
 * Phone notifications with the app closed. Our small server only gets when to send and words with empty places
 * ("Hey {name}, time for {workout}."). The real text stays in this phone's database, and public/push-sw.js reads it there.
 */
/** The address of our server (server/README.md). It is public. Empty means reminders with the app closed and calendar links stay off. */
const SERVER = 'https://muscle-app.dancooperre.workers.dev'
export const pushServer = (): string | undefined => ((import.meta.env.VITE_PUSH_URL as string | undefined) || SERVER).replace(/\/$/, '') || undefined
export const DB = 'muscle-app-reminders'
/** the server sends for two weeks at most, then forgets someone who stopped opening the app */
export const PUSH_DAYS = 14

export interface PushBody { subscription: { endpoint: string; keys: { p256dh: string; auth: string } }; items: { id: string; at: number; text: string }[] }
/** Everything that leaves the phone, and nothing else. */
export function pushBody(sub: PushSubscriptionJSON, list: Reminder[], now: number): PushBody {
  return {
    subscription: { endpoint: sub.endpoint ?? '', keys: { p256dh: sub.keys?.p256dh ?? '', auth: sub.keys?.auth ?? '' } },
    items: list.filter((r) => r.at > now && r.at < now + PUSH_DAYS * 864e5).slice(0, 200).map((r) => ({ id: r.id, at: r.at, text: r.template })),
  }
}
export const PAGE: Record<Reminder['kind'], string> = { morning: 'plan', workout: 'workout', meal: 'eat', shake: 'eat', checkin: 'checkin', bed: 'progress', streak: 'plan', event: 'calendar' }

/** The texts for the service worker, which can not read localStorage. */
function saveTexts(list: Reminder[]): Promise<void> {
  return new Promise((ok, no) => {
    const r = indexedDB.open(DB, 1)
    r.onupgradeneeded = () => r.result.createObjectStore('texts')
    r.onerror = () => no(r.error)
    r.onsuccess = () => {
      const tx = r.result.transaction('texts', 'readwrite'), s = tx.objectStore('texts')
      s.clear()
      for (const x of list) s.put({ text: x.text, page: PAGE[x.kind] }, x.id)
      tx.oncomplete = () => { r.result.close(); ok() }
      tx.onerror = () => { r.result.close(); no(tx.error) }
    }
  })
}
const post = async (path: string, body: unknown): Promise<boolean> => (await fetch(`${pushServer()}${path}`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) })).ok
const worker = async () => (await navigator.serviceWorker.getRegistration()) ?? undefined
const bytes = (b64: string) => Uint8Array.from(atob(b64.replace(/-/g, '+').replace(/_/g, '/')), (c) => c.charCodeAt(0))

export type PushResult = 'on' | 'denied' | 'failed'
/** Only ever called from a button tap, because it asks for permission. */
export async function enablePush(list: Reminder[]): Promise<PushResult> {
  if ((await Notification.requestPermission()) !== 'granted') return 'denied'
  try {
    const reg = await worker(), key = await (await fetch(`${pushServer()}/key`)).text()
    if (!reg || !key) return 'failed'
    if (!(await reg.pushManager.getSubscription())) await reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: bytes(key.trim()) })
    return (await syncPush(list)) ? 'on' : 'failed'
  } catch { return 'failed' }
}
/** Sends the new list of times. False means it did not arrive, and the older list still counts. */
export async function syncPush(list: Reminder[]): Promise<boolean> {
  try {
    const sub = await (await worker())?.pushManager.getSubscription()
    if (!sub || !pushServer()) return false
    await saveTexts(list)
    return await post('/subscribe', pushBody(sub.toJSON(), list, Date.now()))
  } catch { return false }
}
export async function disablePush(): Promise<void> {
  try {
    const sub = await (await worker())?.pushManager.getSubscription()
    if (sub) { if (pushServer()) await post('/unsubscribe', { endpoint: sub.endpoint }).catch(() => false); await sub.unsubscribe() }
  } catch { /* the server drops a phone it can not reach */ }
  try { indexedDB.deleteDatabase(DB) } catch { /* nothing saved */ }
}
/** A notification right now, to see what it looks like. */
export async function showNow(text: string): Promise<boolean> {
  try { const reg = await worker(); if (!reg) return false; await reg.showNotification('Muscle App', { body: text, icon: 'logo-v2-192.png', tag: 'test' }); return true } catch { return false }
}
