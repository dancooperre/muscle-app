import type { CalEvent } from './ics'
import type { DaySlot } from './freetime'
import { CAL_NAME } from './mycal'
import { ymd } from './week'
// Real Google Calendar connection (Google Identity Services, token kept in memory only).
/** Our app at Google (Dan, December 23, 2026). Public by design: it only works from our own web address. There is no secret, and none may ever be added here. */
const CLIENT_ID = '383346809197-6mkjsg124aa2qbmlknmrtge28eshb823.apps.googleusercontent.com'
/**
 * One permission: a calendar of our own in their Google Calendar, and nothing else (Dan, December 24, 2026). We can not see their other
 * calendars. Google calls this one non-sensitive, so the app needs no review and no web address of its own. privacy.html has to name it.
 */
const SCOPES = 'https://www.googleapis.com/auth/calendar.app.created'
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
      callback: (r: { access_token?: string; error?: string; scope?: string }) => {
        if (r.error || !r.access_token) return reject(new Error(r.error || 'no_token'))
        // people can untick the permission on Google's screen
        if (r.scope !== undefined && !r.scope.split(' ').includes(SCOPES)) return reject(new Error('access_denied'))
        token = r.access_token
        resolve()
      },
      error_callback: (e: { type?: string }) => reject(new Error(e.type || 'popup_failed')),
    })
    client.requestAccessToken()
  })
}

// ---- our calendar and its events -----------------------------------------------------------------------------
const API = 'https://www.googleapis.com/calendar/v3/calendars'
const eventsOf = (cal: string) => `${API}/${encodeURIComponent(cal)}/events`
/** Google sign-ins end after an hour, and we never store them. Then this error asks to connect again. */
export class SignedOut extends Error {}
async function call(url: string, init: RequestInit = {}): Promise<any> {
  if (!token) throw new SignedOut('signed_out')
  const res = await fetch(url, { ...init, headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' } })
  if (res.status === 401) { token = null; throw new SignedOut('signed_out') }
  if (!res.ok) throw new Error(`calendar_${res.status}`)
  return res.status === 204 ? undefined : res.json()
}
interface GEvent { id: string; status?: string; start?: { dateTime?: string } }
const gone = (x: unknown) => x instanceof Error && /_(404|410)$/.test(x.message)
/** Our calendar at Google: the one we made before, or a new one when there is none or they deleted it. */
export async function openCalendar(id?: string): Promise<string> {
  if (id) {
    try { await call(`${eventsOf(id)}?maxResults=1&fields=kind`); return id }
    catch (x) { if (!gone(x)) throw x }
  }
  return (await call(API, { method: 'POST', body: JSON.stringify({ summary: CAL_NAME, description: 'Your workouts, food plan and events from Muscle App.', timeZone: Intl.DateTimeFormat().resolvedOptions().timeZone }) })).id
}
/** Workouts from before December 24, 2026 are in their main calendar. We take them out when Google still allows it, and leave them when not. */
export async function dropOld(ids: string[]): Promise<void> {
  for (const id of ids) { try { await call(`${eventsOf('primary')}/${encodeURIComponent(id)}`, { method: 'DELETE' }) } catch (x) { if (x instanceof SignedOut) throw x } }
}
/** Marks our own events, so another phone or browser of the same person finds them instead of adding them twice. */
const MARK = 'muscleapp'
const nextDay = (d: Date) => new Date(d.getFullYear(), d.getMonth(), d.getDate() + 1)
// `date: null` clears the other kind when an event changes between a whole day and a time
const when = (e: CalEvent) => (e.allDay ? { start: { date: ymd(e.start), dateTime: null }, end: { date: ymd(nextDay(e.start)), dateTime: null }, transparency: 'transparent' } : { start: { dateTime: e.start.toISOString(), date: null }, end: { dateTime: e.end.toISOString(), date: null } })
const bodyOf = (e: CalEvent, mark = MARK) => JSON.stringify({ extendedProperties: { private: { app: mark } }, summary: e.title, description: e.description, ...when(e), reminders: { useDefault: false, overrides: (e.alarmMinutes ?? []).slice(0, 5).map((minutes) => ({ method: 'popup', minutes })) } })
/** Adds a workout, or moves the one we added before. Returns its id. */
export async function saveEvent(cal: string, e: CalEvent, id?: string, mark = MARK): Promise<string> {
  if (id) {
    try { return (await call(`${eventsOf(cal)}/${encodeURIComponent(id)}`, { method: 'PATCH', body: bodyOf(e, mark) })).id }
    catch (x) { if (!gone(x)) throw x } // they deleted it: make a new one
  }
  return (await call(eventsOf(cal), { method: 'POST', body: bodyOf(e, mark) })).id
}
async function removeEvent(cal: string, id: string): Promise<void> {
  try { await call(`${eventsOf(cal)}/${encodeURIComponent(id)}`, { method: 'DELETE' }) }
  catch (x) { if (!gone(x)) throw x } // already gone
}
export interface PlannedEvent { date: string; start: string; mins?: number; usual?: true; event: CalEvent }
/** Changes when anything in the event changes, so we know when the calendar is behind. */
export const eventKey = (e: CalEvent): string => [e.start.getTime(), e.end.getTime(), (e.alarmMinutes ?? []).join('+'), e.title].join('|')
/** Workouts of ours that are in the calendar but not known on this phone, by day. */
async function lostEvents(cal: string, events: PlannedEvent[], known: (string | undefined)[]): Promise<Record<string, string>> {
  const at = events.map((e) => e.event.start.getTime())
  const q = new URLSearchParams({ singleEvents: 'true', maxResults: '100', privateExtendedProperty: `app=${MARK}`, timeMin: new Date(Math.min(...at) - 864e5).toISOString(), timeMax: new Date(Math.max(...at) + 864e5).toISOString(), fields: 'items(id,status,start)' })
  const items: GEvent[] = (await call(`${eventsOf(cal)}?${q}`)).items ?? []
  return Object.fromEntries(items.filter((e) => e.status !== 'cancelled' && e.start?.dateTime && !known.includes(e.id)).map((e) => [ymd(new Date(e.start!.dateTime!)), e.id]))
}
/**
 * Makes the calendar match the plan for these dates: adds new workouts, moves the ones we added before, and takes out
 * ours on days that are now rest days. Only touches events we made. `save` runs after every step, so a stop halfway never adds one twice.
 */
export async function syncEvents(cal: string, dates: string[], events: PlannedEvent[], slots: () => Record<string, DaySlot>, save: (date: string, slot: DaySlot) => void): Promise<void> {
  for (const date of dates) {
    const old = slots()[date]
    if (!old?.eventId || events.some((e) => e.date === date)) continue
    await removeEvent(cal, old.eventId)
    save(date, { start: old.start, ...(old.mins ? { mins: old.mins } : {}), ...(old.usual ? { usual: true } : {}) })
  }
  const fresh = events.filter((e) => !slots()[e.date]?.eventId), lost = fresh.length ? await lostEvents(cal, fresh, Object.values(slots()).map((x) => x.eventId)) : {}
  for (const e of events) {
    const eventId = await saveEvent(cal, e.event, slots()[e.date]?.eventId ?? lost[e.date])
    save(e.date, { start: e.start, ...(e.mins ? { mins: e.mins } : {}), ...(e.usual ? { usual: true } : {}), eventId, synced: eventKey(e.event) })
  }
}

export interface Extra { key: string; date: string; event: CalEvent }
export type Sent = Record<string, { id: string; sig: string }>
export const extraSig = (e: CalEvent): string => `${eventKey(e)}|${e.allDay ? 'day' : ''}|${e.description ?? ''}`
/** What differs between what we want in the calendar and what we last sent. Days that are over stay as they were. */
export function extrasDiff(want: Extra[], sent: Sent, today: string): { save: Extra[]; drop: string[] } {
  const keys = new Set(want.map((x) => x.key))
  return { save: want.filter((x) => sent[x.key]?.sig !== extraSig(x.event)), drop: Object.keys(sent).filter((k) => !keys.has(k) && k.slice(-10) >= today) }
}
/** Their typed events and the food plan. `save` runs after every step, so a stop halfway never adds one twice. */
export async function syncExtras(cal: string, want: Extra[], sent: () => Sent, save: (key: string, x: Sent[string] | undefined) => void, today: string): Promise<void> {
  const d = extrasDiff(want, sent(), today)
  for (const k of d.drop) { await removeEvent(cal, sent()[k].id); save(k, undefined) }
  for (const x of d.save) save(x.key, { id: await saveEvent(cal, x.event, sent()[x.key]?.id, `${MARK}-more`), sig: extraSig(x.event) })
}
