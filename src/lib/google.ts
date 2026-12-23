import type { CalEvent } from './ics'
import type { DaySlot, Span } from './freetime'
import { ymd } from './week'
// Real Google Calendar connection (Google Identity Services, token kept in memory only).
/** Our app at Google (Dan, December 23, 2026). Public by design: it only works from our own web address. There is no secret, and none may ever be added here. */
const CLIENT_ID = '383346809197-6mkjsg124aa2qbmlknmrtge28eshb823.apps.googleusercontent.com'
const SCOPES = 'https://www.googleapis.com/auth/calendar.freebusy https://www.googleapis.com/auth/calendar.events.owned'
let token: string | null = null

export const getGoogleToken = () => token
export const googleClientId = (): string | undefined => import.meta.env.VITE_GOOGLE_CLIENT_ID || CLIENT_ID || undefined

let loading: Promise<void> | undefined
/** Loaded before the tap where we can: phones only open the sign-in window right after a tap. */
export function loadGis(): Promise<void> {
  return (loading ??= new Promise<void>((resolve, reject) => {
    if ((window as any).google?.accounts?.oauth2) return resolve()
    const s = document.createElement('script')
    s.src = 'https://accounts.google.com/gsi/client'
    s.async = true
    s.onload = () => resolve()
    s.onerror = () => reject(new Error('script_blocked'))
    document.head.appendChild(s)
  }).catch((e) => { loading = undefined; throw e }))
}

export async function connectGoogle(clientId: string): Promise<void> {
  await loadGis()
  await new Promise<void>((resolve, reject) => {
    const client = (window as any).google.accounts.oauth2.initTokenClient({
      client_id: clientId,
      scope: SCOPES,
      prompt: '', // Google only asks for permission the first time
      callback: (r: { access_token?: string; error?: string }) => {
        if (r.error || !r.access_token) return reject(new Error(r.error || 'no_token'))
        token = r.access_token
        resolve()
      },
      error_callback: (e: { type?: string }) => reject(new Error(e.type || 'popup_failed')),
    })
    client.requestAccessToken()
  })
  // Prove the token works by asking for busy times (free/busy scope).
  const now = new Date()
  const res = await fetch('https://www.googleapis.com/calendar/v3/freeBusy', {
    method: 'POST',
    headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' },
    body: JSON.stringify({ timeMin: now.toISOString(), timeMax: new Date(now.getTime() + 864e5).toISOString(), items: [{ id: 'primary' }] }),
  })
  if (!res.ok) { token = null; throw new Error(`verify_${res.status}`) }
}

// ---- busy times and events -----------------------------------------------------------------------------
const API = 'https://www.googleapis.com/calendar/v3/calendars/primary/events'
/** Google sign-ins end after an hour, and we never store them. Then this error asks to connect again. */
export class SignedOut extends Error {}
async function call(url: string, init: RequestInit = {}): Promise<any> {
  if (!token) throw new SignedOut('signed_out')
  const res = await fetch(url, { ...init, headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' } })
  if (res.status === 401) { token = null; throw new SignedOut('signed_out') }
  if (!res.ok) throw new Error(`calendar_${res.status}`)
  return res.status === 204 ? undefined : res.json()
}
interface GEvent { id: string; status?: string; transparency?: string; start?: { dateTime?: string }; end?: { dateTime?: string } }
/** Events to busy times. Ours, all-day ones and the ones marked as free do not count. */
export const busyFrom = (items: GEvent[], ours: string[]): Span[] =>
  items.filter((e) => !ours.includes(e.id) && e.status !== 'cancelled' && e.transparency !== 'transparent' && e.start?.dateTime && e.end?.dateTime)
    .map((e) => ({ start: Date.parse(e.start!.dateTime!), end: Date.parse(e.end!.dateTime!) }))
/** When they are busy. Only times are asked for, never titles, places or people. */
export async function listBusy(from: number, to: number, ours: string[] = []): Promise<Span[]> {
  const items: GEvent[] = []
  let page: string | undefined
  do {
    const q = new URLSearchParams({ singleEvents: 'true', maxResults: '250', timeMin: new Date(from).toISOString(), timeMax: new Date(to).toISOString(), fields: 'nextPageToken,items(id,status,transparency,start,end)', ...(page ? { pageToken: page } : {}) })
    const r = await call(`${API}?${q}`)
    items.push(...(r.items ?? [])); page = r.nextPageToken
  } while (page && items.length < 2000)
  return busyFrom(items, ours)
}
/** Marks our own events, so another phone or browser of the same person finds them instead of adding them twice. */
const MARK = 'muscleapp'
const bodyOf = (e: CalEvent) => JSON.stringify({ extendedProperties: { private: { app: MARK } }, summary: e.title, description: e.description, start: { dateTime: e.start.toISOString() }, end: { dateTime: e.end.toISOString() }, reminders: { useDefault: false, overrides: (e.alarmMinutes ?? []).slice(0, 5).map((minutes) => ({ method: 'popup', minutes })) } })
/** Adds a workout, or moves the one we added before. Returns its id. */
export async function saveEvent(e: CalEvent, id?: string): Promise<string> {
  if (id) {
    try { return (await call(`${API}/${encodeURIComponent(id)}`, { method: 'PATCH', body: bodyOf(e) })).id }
    catch (x) { if (!(x instanceof Error) || !/_(404|410)$/.test(x.message)) throw x } // they deleted it: make a new one
  }
  return (await call(API, { method: 'POST', body: bodyOf(e) })).id
}
async function removeEvent(id: string): Promise<void> {
  try { await call(`${API}/${encodeURIComponent(id)}`, { method: 'DELETE' }) }
  catch (x) { if (!(x instanceof Error) || !/_(404|410)$/.test(x.message)) throw x } // already gone
}
export interface PlannedEvent { date: string; start: string; mins?: number; usual?: true; event: CalEvent }
/** Changes when anything in the event changes, so we know when the calendar is behind. */
export const eventKey = (e: CalEvent): string => [e.start.getTime(), e.end.getTime(), (e.alarmMinutes ?? []).join('+'), e.title].join('|')
/** Workouts of ours that are in the calendar but not known on this phone, by day. */
async function lostEvents(events: PlannedEvent[], known: (string | undefined)[]): Promise<Record<string, string>> {
  const at = events.map((e) => e.event.start.getTime())
  const q = new URLSearchParams({ singleEvents: 'true', maxResults: '100', privateExtendedProperty: `app=${MARK}`, timeMin: new Date(Math.min(...at) - 864e5).toISOString(), timeMax: new Date(Math.max(...at) + 864e5).toISOString(), fields: 'items(id,status,start)' })
  const items: GEvent[] = (await call(`${API}?${q}`)).items ?? []
  return Object.fromEntries(items.filter((e) => e.status !== 'cancelled' && e.start?.dateTime && !known.includes(e.id)).map((e) => [ymd(new Date(e.start!.dateTime!)), e.id]))
}
/**
 * Makes the calendar match the plan for these dates: adds new workouts, moves the ones we added before, and takes out
 * ours on days that are now rest days. Only touches events we made. `save` runs after every step, so a stop halfway never adds one twice.
 */
export async function syncEvents(dates: string[], events: PlannedEvent[], slots: () => Record<string, DaySlot>, save: (date: string, slot: DaySlot) => void): Promise<void> {
  for (const date of dates) {
    const old = slots()[date]
    if (!old?.eventId || events.some((e) => e.date === date)) continue
    await removeEvent(old.eventId)
    save(date, { start: old.start, ...(old.mins ? { mins: old.mins } : {}), ...(old.usual ? { usual: true } : {}) })
  }
  const fresh = events.filter((e) => !slots()[e.date]?.eventId), lost = fresh.length ? await lostEvents(fresh, Object.values(slots()).map((x) => x.eventId)) : {}
  for (const e of events) {
    const eventId = await saveEvent(e.event, slots()[e.date]?.eventId ?? lost[e.date])
    save(e.date, { start: e.start, ...(e.mins ? { mins: e.mins } : {}), ...(e.usual ? { usual: true } : {}), eventId, synced: eventKey(e.event) })
  }
}
