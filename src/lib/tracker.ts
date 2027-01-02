import type { DayCheck } from './daycheck'
import { isTime } from './freetime'
import { pushServer } from './pushsync'
import { okHours } from './sleep'
import { okDay } from './typedmax'
import { addDays, parseYmd, ymd } from './week'

/**
 * A watch or band fills in the sleep (Dan, January 2, 2027: "it's more exact, and you can keep the exact time they slept").
 * The first one is Google Health: every Fitbit and the Pixel Watch. The key is locked by our server (server/src/tracker.ts)
 * and stays on this phone, apart from everything else that is saved, so it is never in a backup file.
 */
/** On for everyone since January 2, 2027 (Dan: "you can add it to the site"). Until Google's review only Gmails on our test list get in, and the page says so. */
export const TRACKER_LIVE = true
/** Google's review is not done yet: people have to ask for a place on the test list. */
export const TESTERS_ONLY = true
const TEST = 'muscle-tracker-test', KEY = 'muscle-tracker', ASKED = 'muscle-tracker-asked'
const read = (k: string): string | undefined => { try { return localStorage.getItem(k) ?? undefined } catch { return undefined } }
const write = (k: string, v?: string): void => { try { if (v === undefined) localStorage.removeItem(k); else localStorage.setItem(k, v) } catch { /* no storage: they sign in again next time */ } }
export const trackerOn = (): boolean => !!pushServer() && (TRACKER_LIVE || read(TEST) === '1')
export const setTrackerTest = (on: boolean): void => write(TEST, on ? '1' : undefined)
/** Under 18 connecting stays closed until a lawyer has looked at it. The test link opens it on one phone. Typing is open for everyone. */
export const mayConnect = (p: { age?: number }): boolean => trackerOn() && (!careful(p) || read(TEST) === '1')
export const trackerKey = (): string | undefined => read(KEY)
const dropKey = (): void => { write(KEY); write(ASKED) }
/** Everything of the tracker outside the store, for "Erase all my data". */
export const forgetTracker = (): void => { dropKey(); write(TEST) }

/** Under 18, or an age we do not know: a parent says yes first, and we read the times of the night and nothing else. */
export const careful = (p: { age?: number }): boolean => p.age === undefined || p.age < 18

// ---- signing in --------------------------------------------------------------------------------------------------
const HOUR = 3_600_000
/** The random word comes back with the key, so a key we did not ask for is never used. Under 18 we ask for sleep only. */
export function connectUrl(minor: boolean, now = Date.now()): string {
  const state = btoa(String.fromCharCode(...crypto.getRandomValues(new Uint8Array(24)))).replace(/\+/g, '-').replace(/\//g, '_')
  write(ASKED, `${now}.${state}`)
  return `${pushServer()}/tracker/google/start?state=${state}${minor ? '&only=sleep' : ''}`
}
export const isWaiting = (now = Date.now()): boolean => { const at = Number(read(ASKED)?.split('.')[0]); return at > now - HOUR && at <= now }
/** `other`: this is a different browser than the one that asked, such as Safari next to the app on the iPhone home screen. */
export function takeTrackerKey(state: string | null, key: string | null, now = Date.now()): 'in' | 'other' {
  if (!state || !key || !isWaiting(now) || read(ASKED)?.split('.')[1] !== state) return 'other'
  write(KEY, key); write(ASKED)
  return 'in'
}
export const codeOf = (state: string, key: string): string => `${state}.${key}`
export const takeCode = (code: string, now = Date.now()): boolean => { const [state, key] = code.trim().split('.'); return !!key && takeTrackerKey(state, key, now) === 'in' }

// ---- what is kept ------------------------------------------------------------------------------------------------
export interface Night { bed: string; up: string; /** minutes really asleep */ mins: number; deep?: number; light?: number; rem?: number; awake?: number }
export interface Workout { at: string; name: string; mins: number; avg?: number }
export type Half = number | null
export interface TrackDay { night?: Night; rest?: number; hrv?: number; avg?: number; low?: number; high?: number; steps?: number; workouts?: Workout[]; /** the day in 48 half hours: the average heart rate, and the steps. Nothing measured is null */ beats?: Half[]; walk?: Half[]; /** the heart rate of every minute, 1,440 in a day, for the last days */ fine?: Half[]; /** typed only: the heart rate while active or just after, never the resting one */ move?: number }
export interface Tracker { with: 'google'; /** when the numbers last came */ at?: number; days: Record<string, TrackDay>; /** the sign-in ended, they have to do it again */ out?: true; /** a parent said yes, for someone under 18 */ parent?: true }
/** A phone has little room for the app, and two years of days is enough to look back on. The nights themselves stay in the daily check. */
const KEEP = 730
/** Half hours take room, so only the last 2 weeks keep them. */
export const KEEP_LINES = 14
/** Every minute takes more room, about 5 KB a day. */
export const KEEP_FINE = 7
const MINUTES = 1440
const within = (x: unknown, lo: number, hi: number): number | undefined => (typeof x === 'number' && Number.isFinite(x) && x >= lo && x <= hi ? Math.round(x) : undefined)
const some = <T extends object>(x: T): T | undefined => { const l = Object.entries(x).filter(([, v]) => v !== undefined); return l.length ? (Object.fromEntries(l) as T) : undefined }
function cleanNight(x: any): Night | undefined {
  const mins = within(x?.mins, 1, 960)
  return isTime(x?.bed) && isTime(x?.up) && mins !== undefined ? some<Night>({ bed: x.bed, up: x.up, mins, deep: within(x.deep, 0, 960), light: within(x.light, 0, 960), rem: within(x.rem, 0, 960), awake: within(x.awake, 0, 960) }) : undefined
}
const cleanWorkout = (x: any): Workout[] => { const mins = within(x?.mins, 1, 1440); return isTime(x?.at) && typeof x.name === 'string' && x.name && mins ? [some<Workout>({ at: x.at, name: x.name.slice(0, 40), mins, avg: within(x.avg, 25, 250) })!] : [] }
const cleanLine = (x: any, lo: number, hi: number, size = 48): Half[] | undefined => { if (!Array.isArray(x) || x.length !== size) return undefined; const l = x.map((v) => within(v, lo, hi) ?? null); return l.some((v) => v !== null) ? l : undefined }
function cleanDay(x: any): TrackDay | undefined {
  const workouts = (Array.isArray(x?.workouts) ? x.workouts.slice(0, 20) : []).flatMap(cleanWorkout)
  return some<TrackDay>({ night: cleanNight(x?.night), rest: within(x?.rest, 25, 200), hrv: within(x?.hrv, 1, 400), avg: within(x?.avg, 25, 250), low: within(x?.low, 20, 250), high: within(x?.high, 25, 250), steps: within(x?.steps, 0, 200_000), workouts: workouts.length ? workouts : undefined, beats: cleanLine(x?.beats, 25, 250), walk: cleanLine(x?.walk, 0, 20_000), fine: cleanLine(x?.fine, 25, 250, MINUTES) })
}
export function cleanTracker(v: any): Tracker | undefined {
  if (!v || v.with !== 'google') return undefined
  const days = Object.entries(typeof v.days === 'object' && v.days ? v.days : {}).flatMap(([d, x]) => { const c = /^\d{4}-\d{2}-\d{2}$/.test(d) ? cleanDay(x) : undefined; return c ? [[d, c] as [string, TrackDay]] : [] }).sort((a, b) => (a[0] < b[0] ? -1 : 1)).slice(-KEEP)
  for (const x of days.slice(0, -KEEP_LINES)) { const { beats: _b, walk: _w, fine: _f, ...rest } = x[1]; x[1] = rest }
  for (const x of days.slice(0, -KEEP_FINE)) { const { fine: _f, ...rest } = x[1]; x[1] = rest }
  return { with: 'google', days: Object.fromEntries(days), ...(typeof v.at === 'number' && Number.isFinite(v.at) ? { at: v.at } : {}), ...(v.out === true ? { out: true as const } : {}), ...(v.parent === true ? { parent: true as const } : {}) }
}

// ---- typed by hand -------------------------------------------------------------------------------------------------
/** What people copy from a watch we can not connect, or measure themselves (Dan, January 2, 2027: "give people chance for a manual input"). The night itself is in the daily check. */
export type Numbers = Pick<TrackDay, 'rest' | 'avg' | 'low' | 'high' | 'hrv' | 'steps' | 'move'>
export const NUMBERS: { id: keyof Numbers; label: string; lo: number; hi: number }[] = [
  { id: 'rest', label: 'Resting heart rate', lo: 25, hi: 200 }, { id: 'avg', label: 'Average heart rate', lo: 25, hi: 250 },
  { id: 'low', label: 'Lowest heart rate', lo: 20, hi: 250 }, { id: 'high', label: 'Highest heart rate', lo: 25, hi: 250 },
  { id: 'move', label: 'Heart rate while active', lo: 25, hi: 250 }, { id: 'hrv', label: 'HRV, in ms', lo: 1, hi: 400 }, { id: 'steps', label: 'Steps', lo: 0, hi: 200_000 },
]
export const cleanNumbers = (x: any): Numbers | undefined => some<Numbers>(Object.fromEntries(NUMBERS.map((n) => [n.id, within(x?.[n.id], n.lo, n.hi)])))
export const cleanAllNumbers = (v: any): Record<string, Numbers> => Object.fromEntries(Object.entries(typeof v === 'object' && v ? v : {}).flatMap(([d, x]) => { const c = okDay(d) ? cleanNumbers(x) : undefined; return c ? [[d, c] as const] : [] }).sort((a, b) => (a[0] < b[0] ? -1 : 1)).slice(-KEEP))
export type Seen = Omit<TrackDay, 'night'> & { date: string; bed?: string; up?: string; hours?: number }
/** Every day with a night or a number, the newest first. What they typed goes before what a watch sent. */
export function seenDays(t: Tracker | undefined, numbers: Record<string, Numbers>, checks: Record<string, DayCheck>): Seen[] {
  const dates = new Set([...Object.keys(t?.days ?? {}).filter((d) => Object.keys(t!.days[d]).some((k) => !['beats', 'walk', 'fine'].includes(k))), ...Object.keys(numbers), ...Object.keys(checks).filter((d) => checks[d].hours !== undefined)])
  return [...dates].sort().reverse().map((date) => {
    const { night, ...d } = t?.days[date] ?? {}, c = checks[date]
    return { date, ...d, ...numbers[date], ...(c?.hours !== undefined ? { bed: c.bed, up: c.up, hours: c.hours } : night ? fromNight(night) : {}) }
  })
}

// ---- reading -----------------------------------------------------------------------------------------------------
export interface Answer { nights?: (Night & { date: string })[]; days?: (TrackDay & { date: string })[]; workouts?: (Workout & { date: string })[]; /** half hours, in real moments (seconds), and from when on they are whole */ parts?: { t: number; h?: number; s?: number }[]; since?: number; missing?: string[]; /** the heart rate of every minute, by day */ fine?: Record<string, Half[]> }
export type Got = { ok: true; data: Answer } | { ok: false; why: 'signin' | 'busy' }
async function post(path: string, body: unknown, get: typeof fetch): Promise<Response | undefined> {
  try { return await get(`${pushServer()}/tracker/google${path}`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) }) } catch { return undefined }
}
/** The first time 30 days, then from two days before the last time: a watch can send a night later. At most 31 days at once. */
export function rangeFor(t: Tracker | undefined, now = new Date()): { from: string; to: string } {
  const since = t?.at ? addDays(new Date(t.at), -2) : addDays(now, -29), far = addDays(now, -29)
  return { from: ymd(since > far && since <= now ? since : far), to: ymd(now) }
}
export async function readTracker(t: Tracker | undefined, now = new Date(), get: typeof fetch = fetch): Promise<Got> {
  const key = trackerKey()
  if (!key) return { ok: false, why: 'signin' }
  const res = await post('/read', { key, ...rangeFor(t, now) }, get)
  if (res?.status === 401) { if (trackerKey() === key) dropKey(); return { ok: false, why: 'signin' } }
  if (!res?.ok) return { ok: false, why: 'busy' }
  try {
    const { key: next, ...data } = await res.json() as Answer & { key?: string }
    // they may have disconnected while this was on its way
    if (trackerKey() !== key) return { ok: false, why: 'signin' }
    if (next) write(KEY, next)
    return { ok: true, data }
  } catch { return { ok: false, why: 'busy' } }
}
/** The days we want in minutes: today and yesterday, because a watch sends late, and the ones of this week we do not have yet. */
export const minuteDays = (t: Tracker | undefined, now = new Date()): string[] => Array.from({ length: KEEP_FINE }, (_, n) => ymd(addDays(now, -n))).filter((d, n) => n < 2 || !t?.days[d]?.fine)
/** Every minute of these days, one day at a time. What does not come is left out: the half hours are still there. */
export async function readMinutes(dates: string[], now = Date.now(), get: typeof fetch = fetch): Promise<Record<string, Half[]>> {
  const key = trackerKey(), out: Record<string, Half[]> = {}
  for (const date of key ? dates : []) {
    const start = parseYmd(date), a = start.getTime() / 1000, b = Math.min(addDays(start, 1).getTime(), now - (now % 60_000)) / 1000
    if (b <= a) continue
    const res = await post('/minutes', { key, a, b }, get)
    if (!res?.ok) break
    try {
      const line: Half[] = Array(MINUTES).fill(null)
      for (const [t, h] of (await res.json() as { beats: [number, number][] }).beats) { const d = new Date(t * 1000); line[d.getHours() * 60 + d.getMinutes()] = h }
      if (line.some((v) => v !== null)) out[date] = line
    } catch { break }
  }
  return out
}
/** Ends it at Google and takes the key off this phone. Without internet the key goes all the same, and `false` says that Google does not know yet. */
export async function endTracker(get: typeof fetch = fetch): Promise<boolean> {
  const key = trackerKey()
  dropKey()
  if (!key) return true
  const res = await post('/stop', { key }, get)
  try { return !!res?.ok && (await res.json() as { gone?: boolean }).gone === true } catch { return false }
}

/** Half hours on the clock of this phone. A day that only came in part is left out, so it never takes the place of a whole one. */
export function linesOf(a: Pick<Answer, 'parts' | 'since'>): Record<string, Pick<TrackDay, 'beats' | 'walk'>> {
  const out: Record<string, { beats: Half[]; walk: Half[] }> = {}
  for (const p of Array.isArray(a.parts) ? a.parts : []) {
    const d = new Date(p.t * 1000), date = Number.isNaN(d.getTime()) ? '' : ymd(d)
    if (!date || parseYmd(date).getTime() / 1000 < (a.since ?? 0)) continue
    const x = (out[date] ??= { beats: Array(48).fill(null), walk: Array(48).fill(null) }), k = d.getHours() * 2 + (d.getMinutes() >= 30 ? 1 : 0)
    if (p.h !== undefined) x.beats[k] = p.h
    if (p.s !== undefined) x.walk[k] = p.s
  }
  return out
}
/** New numbers go on top of what we had. Under 18 only the times of the night are kept, whatever comes in. */
export function addAnswer(t: Tracker, a: Answer, minor: boolean, now = Date.now()): Tracker {
  const days: Record<string, any> = { ...t.days }
  const put = (date: string, x: object) => { days[date] = { ...days[date], ...x } }
  for (const { date, ...n } of a.nights ?? []) put(date, { night: minor ? { bed: n.bed, up: n.up, mins: n.mins } : n })
  if (!minor) {
    for (const { date, ...d } of a.days ?? []) put(date, d)
    for (const [date, l] of Object.entries(linesOf(a))) put(date, l)
    for (const [date, fine] of Object.entries(a.fine ?? {})) put(date, { fine })
    const by = new Map<string, Workout[]>()
    for (const { date, ...w } of a.workouts ?? []) by.set(date, [...(by.get(date) ?? []), w])
    for (const [date, workouts] of by) put(date, { workouts })
  }
  return cleanTracker({ ...t, days, at: now, out: undefined })!
}
const fromNight = (n: Night) => ({ bed: n.bed, up: n.up, hours: n.mins / 60 })
const typed = (c?: DayCheck) => !!c && !c.by && (c.hours !== undefined || !!c.bed || !!c.up)
/** Puts the nights in the daily check. What people typed themselves always stays (`by` is only on nights of the tracker). */
export function nightsInto(checks: Record<string, DayCheck>, t: Tracker, today: string): Record<string, DayCheck> {
  const out = { ...checks }
  for (const [date, d] of Object.entries(t.days)) if (d.night && date <= today && !typed(out[date]) && okHours(d.night.mins / 60)) out[date] = { ...out[date], ...fromNight(d.night), by: 'google' }
  return out
}
/** They want the night of the tracker and not the one they typed. */
export const takeNight = (c: DayCheck | undefined, n: Night): DayCheck => ({ ...c, ...fromNight(n), by: 'google', full: undefined })
/** The tracker knows this night, and they typed something else. */
export const otherNight = (c: DayCheck | undefined, t: Tracker | undefined, date: string): Night | undefined => { const n = t?.days[date]?.night; return n && typed(c) ? n : undefined }
/** Disconnected with "Delete": every night it brought leaves the daily check. How they felt and how sore they were stays. */
export const withoutTracker = (checks: Record<string, DayCheck>): Record<string, DayCheck> => Object.fromEntries(Object.entries(checks).flatMap(([d, c]) => {
  if (!c.by) return [[d, c]]
  const { by: _b, ok: _o, bed: _x, up: _u, hours: _h, full: _f, ...rest } = c
  return Object.keys(rest).some((k) => k !== 'on') ? [[d, rest]] : []
}))
/** A watch sends about every 15 minutes, so looking more often brings nothing new. */
export const isDue = (t: Tracker | undefined, now = Date.now()): boolean => !!t && !t.out && now - (t.at ?? 0) > HOUR / 4
/** The newest days first. */
export const lastDays = (t: Tracker, n = 14): (TrackDay & { date: string })[] => Object.keys(t.days).sort().reverse().slice(0, n).map((date) => ({ date, ...t.days[date] }))
export const dayName = (date: string): string => parseYmd(date).toLocaleDateString('en-US', { weekday: 'short', month: 'short', day: 'numeric' })
