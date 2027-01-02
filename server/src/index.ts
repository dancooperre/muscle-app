import { readCalendar } from './calendar'
import { kroger, type KrogerSetup } from './kroger'
import { tracker, type TrackerSetup } from './tracker'
import { newVapid, send, unb64u, type Vapid } from './webpush'

/**
 * Sends reminders to phones that asked for them. It knows a push address, when to send, and words with empty
 * places such as "Hey {name}". It never gets a name, a weight or calories. It also hands on calendar links (calendar.ts)
 * without keeping anything of them, and does the same for Kroger (kroger.ts) and for watches (tracker.ts).
 */
interface Statement { bind(...v: unknown[]): Statement; run(): Promise<unknown>; all<T>(): Promise<{ results: T[] }> }
export interface Env { DB: { prepare(sql: string): Statement }; VAPID_PUBLIC: string; VAPID_PRIVATE: string; VAPID_SUBJECT: string; ALLOW_ORIGIN: string }
export interface Item { id: string; at: number; text: string }
export interface Row { id: string; endpoint: string; p256dh: string; auth: string; items: string; next_at: number }

const DAY = 864e5
/** Only real push services, so nobody can use this server to call other addresses. */
export const isPushAddress = (u: unknown): u is string => {
  if (typeof u !== 'string' || u.length > 1000) return false
  try {
    const { protocol, hostname, port } = new URL(u)
    return protocol === 'https:' && !port && (hostname === 'fcm.googleapis.com' || hostname === 'updates.push.services.mozilla.com' || /\.(push\.apple\.com|notify\.windows\.com|push\.services\.mozilla\.com)$/.test(hostname))
  } catch { return false }
}
const size = (s: unknown): number => { try { return typeof s === 'string' ? unb64u(s).length : 0 } catch { return 0 } }
/** The texts the app is allowed to send: short, and any personal part still an empty place. */
export function cleanItems(raw: unknown, now: number): Item[] {
  if (!Array.isArray(raw)) return []
  return raw.slice(0, 200).flatMap((x): Item[] =>
    typeof x?.id === 'string' && /^\d{4}-\d{2}-\d{2}-[a-z0-9]{1,12}$/.test(x.id) && Number.isFinite(x.at) && x.at > now - 60_000 && x.at < now + 15 * DAY && typeof x.text === 'string' && x.text.length <= 200
      ? [{ id: x.id, at: Math.round(x.at), text: x.text }] : []).sort((a, b) => a.at - b.at)
}
const idOf = async (endpoint: string): Promise<string> => [...new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(endpoint)))].map((b) => b.toString(16).padStart(2, '0')).join('')

const cors = (origin: string) => ({ 'Access-Control-Allow-Origin': origin, 'Access-Control-Allow-Methods': 'GET, POST', 'Access-Control-Allow-Headers': 'Content-Type', 'Cache-Control': 'no-store', Vary: 'Origin' })
export async function handle(req: Request, env: Env, now = Date.now()): Promise<Response> {
  const headers = cors(env.ALLOW_ORIGIN)
  const answer = (status: number, body: string | null = null) => new Response(body, { status, headers })
  const { pathname } = new URL(req.url)
  if (req.method === 'OPTIONS') return answer(204)
  if (req.method === 'GET' && pathname === '/key') return answer(200, env.VAPID_PUBLIC)
  if (req.method !== 'POST') return answer(404)
  const text = await req.text()
  if (text.length > 60_000) return answer(413)
  let body: any
  try { body = JSON.parse(text) } catch { return answer(400) }

  if (pathname === '/unsubscribe') {
    if (!isPushAddress(body?.endpoint)) return answer(400)
    await env.DB.prepare('DELETE FROM phones WHERE id = ?').bind(await idOf(body.endpoint)).run()
    return answer(204)
  }
  if (pathname !== '/subscribe') return answer(404)
  const s = body?.subscription
  if (!isPushAddress(s?.endpoint) || size(s?.keys?.p256dh) !== 65 || size(s?.keys?.auth) !== 16) return answer(400)
  const items = cleanItems(body.items, now), id = await idOf(s.endpoint)
  if (!items.length) await env.DB.prepare('DELETE FROM phones WHERE id = ?').bind(id).run()
  else await env.DB.prepare('INSERT OR REPLACE INTO phones (id, endpoint, p256dh, auth, items, next_at) VALUES (?, ?, ?, ?, ?, ?)').bind(id, s.endpoint, s.keys.p256dh, s.keys.auth, JSON.stringify(items), items[0].at).run()
  return answer(204)
}

/** A free Worker may make 50 calls to other servers per run, so a busy minute carries on in the next one. */
const BATCH = 45, LATE = 30 * 60_000
export async function sendDue(env: Env, now = Date.now(), get: typeof fetch = fetch): Promise<number> {
  const vapid: Vapid = { publicKey: env.VAPID_PUBLIC, privateKey: env.VAPID_PRIVATE, subject: env.VAPID_SUBJECT }
  const { results } = await env.DB.prepare('SELECT * FROM phones WHERE next_at <= ? ORDER BY next_at LIMIT ?').bind(now, BATCH).all<Row>()
  let sent = 0
  await Promise.all(results.map(async (r) => {
    const items = JSON.parse(r.items) as Item[], left = items.filter((x) => x.at > now)
    // two at the same minute become one: the last one says the most useful thing
    const due = items.filter((x) => x.at <= now && x.at > now - LATE).at(-1)
    let gone = false
    if (due) {
      try {
        const status = await send(r, JSON.stringify({ id: due.id, text: due.text }), vapid, now, get)
        gone = status === 404 || status === 410
        if (status < 300) sent++
      } catch { /* one bad address must not stop the others */ }
    }
    // only when the phone did not send a new list in the meantime
    if (gone || !left.length) await env.DB.prepare('DELETE FROM phones WHERE id = ? AND items = ?').bind(r.id, r.items).run()
    else await env.DB.prepare('UPDATE phones SET items = ?, next_at = ? WHERE id = ? AND items = ?').bind(JSON.stringify(left), left[0].at, r.id, r.items).run()
  }))
  return sent
}

// ---- how it runs at Cloudflare ----------------------------------------------------------------------------
interface Sql { exec(q: string, ...v: unknown[]): { toArray(): unknown[] } }
interface Place { storage: { sql: Sql; get<T>(k: string): Promise<T | undefined>; put(k: string, v: unknown): Promise<void> }; blockConcurrencyWhile<T>(f: () => Promise<T>): Promise<T> }
interface Setup extends KrogerSetup, TrackerSetup { REMINDERS: { idFromName(n: string): unknown; get(id: unknown): { fetch(r: Request | string): Promise<Response> } }; ALLOW_ORIGIN: string; VAPID_SUBJECT: string }
const TABLE = `CREATE TABLE IF NOT EXISTS phones (id TEXT PRIMARY KEY, endpoint TEXT NOT NULL, p256dh TEXT NOT NULL, auth TEXT NOT NULL, items TEXT NOT NULL, next_at INTEGER NOT NULL);
CREATE INDEX IF NOT EXISTS phones_next ON phones (next_at);`
const database = (sql: Sql): Env['DB'] => ({
  prepare(q) {
    let v: unknown[] = []
    const st: Statement = { bind: (...x) => { v = x; return st }, run: async () => { sql.exec(q, ...v) }, all: async <T>() => ({ results: sql.exec(q, ...v).toArray() as T[] }) }
    return st
  },
})
/** The one place that holds the phones, and the key pair it makes for itself the first time. No secret to type in anywhere. */
export class Reminders {
  private env!: Env
  constructor(ctx: Place, setup: Setup) {
    void ctx.blockConcurrencyWhile(async () => {
      ctx.storage.sql.exec(TABLE)
      let keys = await ctx.storage.get<{ publicKey: string; privateKey: string }>('vapid')
      if (!keys) { keys = await newVapid(); await ctx.storage.put('vapid', keys) }
      this.env = { DB: database(ctx.storage.sql), VAPID_PUBLIC: keys.publicKey, VAPID_PRIVATE: keys.privateKey, VAPID_SUBJECT: setup.VAPID_SUBJECT, ALLOW_ORIGIN: setup.ALLOW_ORIGIN }
    })
  }
  async fetch(req: Request): Promise<Response> {
    if (new URL(req.url).pathname === '/due') { await sendDue(this.env); return new Response(null, { status: 204 }) }
    return handle(req, this.env)
  }
}
const place = (s: Setup) => s.REMINDERS.get(s.REMINDERS.idFromName('all'))

export async function route(req: Request, setup: Setup, get: typeof fetch = fetch): Promise<Response> {
  const { pathname } = new URL(req.url), headers = cors(setup.ALLOW_ORIGIN)
  if (req.method === 'OPTIONS') return new Response(null, { status: 204, headers })
  if (['/key', '/subscribe', '/unsubscribe'].includes(pathname)) return place(setup).fetch(req)
  if (pathname.startsWith('/kroger/')) return kroger(req, setup, get, headers)
  if (pathname.startsWith('/tracker/')) return tracker(req, setup, get, headers)
  if (pathname !== '/calendar' || req.method !== 'POST') return new Response(null, { status: 404, headers })
  if (req.headers.get('Origin') !== setup.ALLOW_ORIGIN) return new Response(null, { status: 403, headers })
  const text = await req.text()
  let url: unknown
  try { url = text.length < 2000 ? JSON.parse(text)?.url : undefined } catch { /* answered as a bad link */ }
  const { status, body } = await readCalendar(url, get)
  return new Response(body ?? null, { status, headers: { ...headers, 'Content-Type': 'text/calendar; charset=utf-8', 'X-Content-Type-Options': 'nosniff' } })
}

export default {
  fetch: (req: Request, setup: Setup) => route(req, setup),
  scheduled: (_e: unknown, setup: Setup, ctx: { waitUntil(p: Promise<unknown>): void }) => ctx.waitUntil(place(setup).fetch('https://reminders/due')),
}
