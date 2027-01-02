import { lock, unlock, type Keys } from './kroger'

/**
 * Watches and bands (Dan, January 2, 2027: "connecting to people's Fitbits, watches, smart trackers of their sleep").
 * The first one is the Google Health API: every Fitbit and the Pixel Watch. Google wants a server with a secret key for a
 * sign-in that lasts, so this stands in between. It saves and logs nothing: the person's key goes to their own phone,
 * locked with our secret, and the numbers go straight on to the phone. It can only read, never change anything at Google.
 * Names and shapes are from Google's own description of the service (health.googleapis.com, v4).
 */
export interface TrackerSetup { ALLOW_ORIGIN: string; APP_URL?: string; GOOGLE_HEALTH_ID?: string; GOOGLE_HEALTH_SECRET?: string }
type Ready = TrackerSetup & { GOOGLE_HEALTH_ID: string; GOOGLE_HEALTH_SECRET: string }
/** One night, in the local time of where they slept. `date` is the day they woke up, `mins` are the minutes really asleep. */
export interface Night { date: string; bed: string; up: string; mins: number; deep?: number; light?: number; rem?: number; awake?: number }
export interface Day { date: string; /** resting heart rate */ rest?: number; /** heart rate variability in ms */ hrv?: number; /** average, lowest and highest heart rate */ avg?: number; low?: number; high?: number; steps?: number }
export interface Workout { date: string; at: string; name: string; mins: number; avg?: number }
/** Half an hour: the average heart rate and the steps in it. `t` is when it starts, in seconds. */
export interface Part { t: number; h?: number; s?: number }
export interface Read { /** the last days in half hours, and from when on they are whole */ parts: Part[]; since: number; nights: Night[]; days: Day[]; workouts: Workout[]; /** what they did not allow, or what Google did not answer */ missing: string[] }

const SCOPE = 'https://www.googleapis.com/auth/googlehealth.'
const SLEEP = `${SCOPE}sleep.readonly`, HEART = `${SCOPE}health_metrics_and_measurements.readonly`, MOVE = `${SCOPE}activity_and_fitness.readonly`
const API = 'https://health.googleapis.com/v4/users/me/dataTypes', WHAT = 'tracker'
const STATE = /^[A-Za-z0-9_-]{20,64}$/, YMD = /^\d{4}-\d{2}-\d{2}$/
export const MAX_DAYS = 31
/** Half hours are for the last days only: a phone has little room. */
export const LINE_DAYS = 7
const DAY = 864e5
const wait = () => AbortSignal.timeout(15_000)
class SignIn extends Error {}
class Refused extends Error {}

const two = (n: number) => String(n).padStart(2, '0')
const shift = (date: string, n: number) => new Date(Date.parse(date) + n * DAY).toISOString().slice(0, 10)
/** Google writes big numbers as words. Anything odd is left out, never guessed. */
const num = (x: unknown, lo: number, hi: number): number | undefined => { const n = typeof x === 'string' && x.trim() ? Number(x) : x; return typeof n === 'number' && Number.isFinite(n) && n >= lo && n <= hi ? n : undefined }
const whole = (x: unknown, lo: number, hi: number) => { const n = num(x, lo, hi); return n === undefined ? undefined : Math.round(n) }
const dateOf = (d: any): string | undefined => { const s = d && `${d.year}-${two(d.month)}-${two(d.day)}`; return s && YMD.test(s) && !Number.isNaN(Date.parse(s)) ? s : undefined }
/** A moment as the clock on the wall showed it: "2026-03-04T04:41:30Z" and "-21600s". */
export function wall(at: unknown, offset: unknown): { date: string; time: string } | undefined {
  const t = typeof at === 'string' ? Date.parse(at) : NaN, o = /^(-?\d+)(?:\.\d+)?s$/.exec(typeof offset === 'string' ? offset : '0s')
  if (Number.isNaN(t) || !o || Math.abs(Number(o[1])) > 15 * 3600) return undefined
  const s = new Date(t + Number(o[1]) * 1000).toISOString()
  return { date: s.slice(0, 10), time: s.slice(11, 16) }
}
const clean = <T extends object>(x: T): T => Object.fromEntries(Object.entries(x).filter(([, v]) => v !== undefined)) as T

/** The one real night of each day: the main sleep, or else the longest. Naps are left out. */
export function nightsOf(points: any[]): Night[] {
  const best = new Map<string, { n: Night; main: boolean }>()
  for (const p of points) {
    const s = p?.sleep, i = s?.interval, a = wall(i?.startTime, i?.startUtcOffset), b = wall(i?.endTime, i?.endUtcOffset)
    const mins = whole(s?.summary?.minutesAsleep, 1, 16 * 60)
    if (!a || !b || mins === undefined || s.metadata?.nap === true || Date.parse(i.endTime) <= Date.parse(i.startTime)) continue
    const stage = (type: string) => whole((Array.isArray(s.summary.stagesSummary) ? s.summary.stagesSummary : []).find((x: any) => x?.type === type)?.minutes, 0, 16 * 60)
    const n = clean<Night>({ date: b.date, bed: a.time, up: b.time, mins, deep: stage('DEEP'), light: stage('LIGHT'), rem: stage('REM'), awake: whole(s.summary.minutesAwake, 0, 16 * 60) })
    const was = best.get(b.date), main = s.metadata?.mainSleep === true
    if (!was || (main && !was.main) || (main === was.main && mins > was.n.mins)) best.set(b.date, { n, main })
  }
  return [...best.values()].map((x) => x.n).sort((a, b) => (a.date < b.date ? -1 : 1))
}
export function workoutsOf(points: any[]): Workout[] {
  return points.flatMap((p): Workout[] => {
    const e = p?.exercise, i = e?.interval, a = wall(i?.startTime, i?.startUtcOffset), active = /^(\d+)(?:\.\d+)?s$/.exec(String(e?.activeDuration ?? ''))
    const mins = Math.round(active ? Number(active[1]) / 60 : (Date.parse(i?.endTime) - Date.parse(i?.startTime)) / 60_000)
    const name = (typeof e?.displayName === 'string' && e.displayName.trim() ? e.displayName : String(e?.exerciseType ?? '').replace(/_/g, ' ').toLowerCase()).trim().slice(0, 40)
    return a && name && mins >= 1 && mins <= 24 * 60 ? [clean<Workout>({ date: a.date, at: a.time, name: name[0].toUpperCase() + name.slice(1), mins, avg: whole(e.metricsSummary?.averageHeartRateBeatsPerMinute, 25, 250) })] : []
  })
}

async function token(s: Ready, form: Record<string, string>, get: typeof fetch, now: number): Promise<(Keys & { s?: string }) | undefined> {
  const res = await get('https://oauth2.googleapis.com/token', { method: 'POST', signal: wait(), headers: { 'Content-Type': 'application/x-www-form-urlencoded', Accept: 'application/json' }, body: new URLSearchParams({ client_id: s.GOOGLE_HEALTH_ID, client_secret: s.GOOGLE_HEALTH_SECRET, ...form }).toString() })
  if (res.status >= 500 || res.status === 429) throw new Error('Google is busy')
  if (!res.ok) return undefined
  const x = await res.json() as { access_token?: string; refresh_token?: string; expires_in?: number; scope?: string }
  return x.access_token ? { a: x.access_token, ...(x.refresh_token ? { r: x.refresh_token } : {}), e: now + (x.expires_in ?? 3600) * 1000, ...(x.scope ? { s: x.scope } : {}) } : undefined
}
async function call(url: string, key: string, get: typeof fetch, body?: unknown): Promise<any> {
  const res = await get(url, { method: body ? 'POST' : 'GET', signal: wait(), headers: { Authorization: `Bearer ${key}`, Accept: 'application/json', ...(body ? { 'Content-Type': 'application/json' } : {}) }, ...(body ? { body: JSON.stringify(body) } : {}) })
  if (res.status === 401) throw new SignIn()
  if (res.status === 403) throw new Refused()
  if (!res.ok) throw new Error(`Google said ${res.status}`)
  return res.json()
}
/** All pages of one kind, at most 4 of them. */
async function list(type: string, filter: string, size: number, key: string, get: typeof fetch): Promise<any[]> {
  const out: any[] = []
  let page = ''
  for (let i = 0; i < 4; i++) {
    const x = await call(`${API}/${type}/dataPoints:reconcile?${new URLSearchParams({ filter, pageSize: String(size), ...(page ? { pageToken: page } : {}) })}`, key, get)
    if (Array.isArray(x?.dataPoints)) out.push(...x.dataPoints)
    if (typeof x?.nextPageToken !== 'string' || !x.nextPageToken) break
    page = x.nextPageToken
  }
  return out
}
const civil = (d: string) => { const [year, month, day] = d.split('-').map(Number); return { date: { year, month, day }, time: {} } }
/** A number for each day, in the days of where they were. Google allows 14 days at once for heart rate. */
async function daily(type: string, from: string, end: string, key: string, get: typeof fetch): Promise<any[]> {
  const parts: [string, string][] = []
  for (let a = from; a < end; a = shift(a, 14)) parts.push([a, shift(a, 14) < end ? shift(a, 14) : end])
  const all = await Promise.all(parts.map(([a, b]) => call(`${API}/${type}/dataPoints:dailyRollUp`, key, get, { range: { start: civil(a), end: civil(b) }, windowSizeDays: 1 })))
  return all.flatMap((x) => (Array.isArray(x?.rollupDataPoints) ? x.rollupDataPoints : []))
}
/** Half hours from one moment to another. Google gives real moments here, and the phone puts them on its own clock. */
async function halves(type: string, a: number, b: number, key: string, get: typeof fetch): Promise<any[]> {
  const x = await call(`${API}/${type}/dataPoints:rollUp`, key, get, { range: { startTime: new Date(a).toISOString(), endTime: new Date(b).toISOString() }, windowSize: '1800s' })
  return Array.isArray(x?.rollupDataPoints) ? x.rollupDataPoints : []
}
/** The heart rate of one day, minute by minute. The phone asks for each day on its own, so one answer never gets too big to read. */
export async function readMinutes(key: string, a: number, b: number, get: typeof fetch): Promise<[number, number][]> {
  const x = await call(`${API}/heart-rate/dataPoints:rollUp`, key, get, { range: { startTime: new Date(a).toISOString(), endTime: new Date(b).toISOString() }, windowSize: '60s', pageSize: 1600 })
  return (Array.isArray(x?.rollupDataPoints) ? x.rollupDataPoints : []).flatMap((p: any): [number, number][] => { const t = Date.parse(String(p?.startTime)) / 1000, h = whole(p?.heartRate?.beatsPerMinuteAvg, 25, 250); return Number.isFinite(t) && h !== undefined ? [[t, h]] : [] })
}
/** Everything from one day up to and with another. Only the kinds they allowed are asked for. */
export async function readGoogle(key: string, scopes: string, from: string, to: string, get: typeof fetch): Promise<Read> {
  const end = shift(to, 1), may = (s: string) => scopes.split(' ').includes(s), missing: string[] = [], days = new Map<string, Day>()
  const put = (date: string | undefined, x: Partial<Day>) => { if (date) days.set(date, { ...days.get(date), ...clean(x), date }) }
  const part = async (name: string, scope: string, f: () => Promise<void>) => {
    if (!may(scope)) { missing.push(name); return }
    try { await f() } catch (e) { if (e instanceof SignIn) throw e; missing.push(name) }
  }
  // a day longer on both sides, because we do not know their time zone
  const first = Math.max(Date.parse(from), Date.parse(to) - (LINE_DAYS - 1) * DAY) - DAY, last = Date.parse(to) + 2 * DAY, parts = new Map<number, Part>()
  const half = (at: unknown, x: Partial<Part>) => { const t = Date.parse(String(at)) / 1000; if (Number.isFinite(t) && Object.values(x).some((v) => v !== undefined)) parts.set(t, { ...parts.get(t), ...clean(x), t }) }
  let nights: Night[] = [], workouts: Workout[] = []
  const between = (field: string) => `${field} >= "${from}" AND ${field} < "${end}"`
  await Promise.all([
    part('sleep', SLEEP, async () => { nights = nightsOf(await list('sleep', between('sleep.interval.civil_end_time'), 25, key, get)) }),
    part('rest', HEART, async () => { for (const p of await list('daily-resting-heart-rate', between('daily_resting_heart_rate.date'), 100, key, get)) put(dateOf(p?.dailyRestingHeartRate?.date), { rest: whole(p.dailyRestingHeartRate?.beatsPerMinute, 25, 200) }) }),
    part('hrv', HEART, async () => { for (const p of await list('daily-heart-rate-variability', between('daily_heart_rate_variability.date'), 100, key, get)) put(dateOf(p?.dailyHeartRateVariability?.date), { hrv: whole(p.dailyHeartRateVariability?.averageHeartRateVariabilityMilliseconds, 1, 400) }) }),
    part('heart', HEART, async () => { for (const p of await daily('heart-rate', from, end, key, get)) put(dateOf(p?.civilStartTime?.date), { avg: whole(p.heartRate?.beatsPerMinuteAvg, 25, 250), low: whole(p.heartRate?.beatsPerMinuteMin, 20, 250), high: whole(p.heartRate?.beatsPerMinuteMax, 25, 250) }) }),
    part('steps', MOVE, async () => { for (const p of await daily('steps', from, end, key, get)) put(dateOf(p?.civilStartTime?.date), { steps: whole(p.steps?.countSum, 0, 200_000) }) }),
    part('heart line', HEART, async () => { for (const p of await halves('heart-rate', first, last, key, get)) half(p?.startTime, { h: whole(p.heartRate?.beatsPerMinuteAvg, 25, 250) }) }),
    part('step line', MOVE, async () => { for (const p of await halves('steps', first, last, key, get)) half(p?.startTime, { s: whole(p.steps?.countSum, 0, 20_000) }) }),
    part('workouts', MOVE, async () => { workouts = workoutsOf(await list('exercise', between('exercise.interval.civil_start_time'), 25, key, get)) }),
  ])
  return { nights, days: [...days.values()].filter((d) => Object.keys(d).length > 1).sort((a, b) => (a.date < b.date ? -1 : 1)), workouts, parts: [...parts.values()].sort((a, b) => a.t - b.t), since: first / 1000, missing }
}

export async function tracker(req: Request, setup: TrackerSetup, get: typeof fetch, headers: Record<string, string>, now = Date.now()): Promise<Response> {
  const url = new URL(req.url), path = url.pathname.slice('/tracker/google'.length)
  const no = (status: number) => new Response(null, { status, headers })
  const json = (body: unknown) => new Response(JSON.stringify(body), { headers: { ...headers, 'Content-Type': 'application/json', 'X-Content-Type-Options': 'nosniff' } })
  // without the two keys everything here is simply not there
  if (!url.pathname.startsWith('/tracker/google/') || !setup.GOOGLE_HEALTH_ID || !setup.GOOGLE_HEALTH_SECRET || !setup.APP_URL) return no(404)
  const s = setup as Ready, back = `${url.origin}/tracker/google/back`
  const go = (to: string) => new Response(null, { status: 302, headers: { Location: to, 'Cache-Control': 'no-store', 'Referrer-Policy': 'no-referrer' } })

  if (req.method === 'GET' && path === '/start') {
    const state = url.searchParams.get('state') ?? ''
    if (!STATE.test(state)) return no(400)
    // under 18 the app asks for sleep and nothing else
    const scope = url.searchParams.get('only') === 'sleep' ? SLEEP : [SLEEP, HEART, MOVE].join(' ')
    return go(`https://accounts.google.com/o/oauth2/v2/auth?${new URLSearchParams({ client_id: s.GOOGLE_HEALTH_ID, redirect_uri: back, response_type: 'code', scope, access_type: 'offline', prompt: 'consent', state })}`)
  }
  if (req.method === 'GET' && path === '/back') {
    const state = url.searchParams.get('state') ?? '', code = url.searchParams.get('code')
    if (!STATE.test(state)) return no(400)
    // behind the #, so the key is never sent to a server or written in its log
    const home = (q: Record<string, string>) => go(`${s.APP_URL}#/tracker?${new URLSearchParams({ state, ...q })}`)
    if (!code || code.length > 2000) return home({ no: url.searchParams.get('error') === 'access_denied' ? 'denied' : 'failed' })
    try {
      const k = await token(s, { grant_type: 'authorization_code', code, redirect_uri: back }, get, now)
      // people can untick sleep on Google's page, and then there is nothing to do here
      if (k && !(k.s ?? '').split(' ').includes(SLEEP)) return home({ no: 'sleep' })
      return home(k ? { key: await lock(k, s.GOOGLE_HEALTH_SECRET, WHAT) } : { no: 'failed' })
    } catch { return home({ no: 'failed' }) }
  }
  if (req.method !== 'POST') return no(404)
  if (req.headers.get('Origin') !== s.ALLOW_ORIGIN) return no(403)
  const text = await req.text()
  if (text.length > 15_000) return no(413)
  let body: any
  try { body = JSON.parse(text) } catch { return no(400) }
  let k = await unlock(body?.key, s.GOOGLE_HEALTH_SECRET, WHAT) as (Keys & { s?: string }) | undefined, fresh = false
  if (!k) return no(401)

  if (path === '/stop') {
    // takes the permission away at Google too
    try { const res = await get('https://oauth2.googleapis.com/revoke', { method: 'POST', signal: wait(), headers: { 'Content-Type': 'application/x-www-form-urlencoded' }, body: new URLSearchParams({ token: k.r ?? k.a }).toString() }); return json({ gone: res.ok }) } catch { return json({ gone: false }) }
  }
  if (path === '/minutes') {
    const { a, b } = body
    if (!Number.isInteger(a) || !Number.isInteger(b) || a < 0 || b <= a || b - a > 26 * 3600 || b > 4e9) return no(400)
    if (!(k.s ?? '').split(' ').includes(HEART)) return no(403)
    // the phone asks right after /read, which renews an old key, so an old one here is only skipped
    try { return json({ beats: await readMinutes(k.a, a * 1000, b * 1000, get) }) } catch { return no(502) }
  }
  if (path !== '/read') return no(404)
  const { from, to } = body
  if (typeof from !== 'string' || typeof to !== 'string' || !YMD.test(from) || !YMD.test(to) || !(Date.parse(from) <= Date.parse(to)) || Date.parse(to) - Date.parse(from) >= MAX_DAYS * DAY) return no(400)
  const renew = async () => { const next = k?.r ? await token(s, { grant_type: 'refresh_token', refresh_token: k.r }, get, now) : undefined; if (next) { k = { ...next, r: next.r ?? k?.r, s: next.s ?? k?.s }; fresh = true } return !!next }
  try {
    if (k.e < now + 60_000 && !(await renew())) return no(401)
    const look = () => readGoogle(k!.a, k!.s ?? '', from, to, get)
    let out: Read
    try { out = await look() } catch (e) { if (!(e instanceof SignIn) || fresh || !(await renew())) throw e; out = await look() }
    // nothing came back at all: try again later, never "no sleep"
    if (out.missing.includes('sleep') && !out.nights.length && !out.days.length) return no(502)
    return json({ ...out, ...(fresh ? { key: await lock(k, s.GOOGLE_HEALTH_SECRET, WHAT) } : {}) })
  } catch (e) { return no(e instanceof SignIn ? 401 : 502) }
}
