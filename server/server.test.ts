import { describe, expect, it } from 'vitest'
import { cleanItems, handle, isPushAddress, route, sendDue, type Env, type Row } from './src/index'
import { linkKind } from './src/calhost'
import { b64u, encrypt, newVapid, unb64u, vapidHeader } from './src/webpush'

const EC = { name: 'ECDH', namedCurve: 'P-256' }
const jwk = (pub: string, d?: string) => { const p = unb64u(pub); return { kty: 'EC', crv: 'P-256', x: b64u(p.slice(1, 33)), y: b64u(p.slice(33)), ...(d ? { d } : {}) } }

describe('web push encryption', () => {
  it('gives exactly the message printed in RFC 8291', async () => {
    const pub = 'BP4z9KsN6nGRTbVYI_c7VJSPQTBtkgcy27mlmlMoZIIgDll6e3vCYLocInmYWAmS6TlzAC8wEqKK6PBru3jl7A8'
    const pair = {
      publicKey: await crypto.subtle.importKey('jwk', jwk(pub), EC, true, []),
      privateKey: await crypto.subtle.importKey('jwk', jwk(pub, 'yfWPiYE-n46HLnH0KqZOF1fJJU3MYrct3AELtAQ-oRw'), EC, true, ['deriveBits']),
    }
    const out = await encrypt('When I grow up, I want to be a watermelon',
      { p256dh: 'BCVxsr7N_eNgVRqvHtD0zTZsEc6-VV-JvLexhqUzORcxaOzi6-AYWXvTBHm4bjyPjs7Vd8pZGH6SRpkNtoIAiw4', auth: 'BTBZMqHH6r4Tts7J_aSIgg' }, { salt: unb64u('DGv6ra1nlYgDCS1FRnbzlw'), pair })
    expect(b64u(out)).toBe('DGv6ra1nlYgDCS1FRnbzlwAAEABBBP4z9KsN6nGRTbVYI_c7VJSPQTBtkgcy27mlmlMoZIIgDll6e3vCYLocInmYWAmS6TlzAC8wEqKK6PBru3jl7A_yl95bQpu6cVPTpK4Mqgkf1CXztLVBSt2Ks3oZwbuwXPXLWyouBWLVWGNWQexSgSxsj_Qulcy4a-fN')
  })
  it('signs for the right push service', async () => {
    const k = await newVapid(), h = await vapidHeader('https://fcm.googleapis.com/fcm/send/abc', { ...k, subject: 'https://example.com' }, 1_000_000)
    const [, t] = /t=([^,]+),/.exec(h)!, [a, b, sig] = t.split('.')
    expect(JSON.parse(atob(b.replace(/-/g, '+').replace(/_/g, '/')))).toEqual({ aud: 'https://fcm.googleapis.com', exp: 1000 + 43200, sub: 'https://example.com' })
    const pub = await crypto.subtle.importKey('raw', unb64u(k.publicKey), { name: 'ECDSA', namedCurve: 'P-256' }, false, ['verify'])
    expect(await crypto.subtle.verify({ name: 'ECDSA', hash: 'SHA-256' }, pub, unb64u(sig), new TextEncoder().encode(`${a}.${b}`))).toBe(true)
  })
})

/** Just enough of the database to run the four queries. */
function fakeDb() {
  const rows = new Map<string, Row>()
  const prepare = (sql: string) => {
    let v: any[] = []
    const st = {
      bind: (...x: unknown[]) => { v = x; return st },
      run: async () => {
        if (sql.startsWith('INSERT')) rows.set(v[0], { id: v[0], endpoint: v[1], p256dh: v[2], auth: v[3], items: v[4], next_at: v[5] })
        else if (sql.startsWith('UPDATE')) { const r = rows.get(v[2]); if (r?.items === v[3]) rows.set(v[2], { ...r!, items: v[0], next_at: v[1] }) }
        else if (sql.includes('AND items')) { if (rows.get(v[0])?.items === v[1]) rows.delete(v[0]) }
        else rows.delete(v[0])
      },
      all: async <T,>() => ({ results: [...rows.values()].filter((r) => r.next_at <= v[0]).slice(0, v[1]) as T[] }),
    }
    return st
  }
  return { rows, prepare }
}
async function setup() {
  const k = await newVapid(), DB = fakeDb()
  const env: Env = { DB, VAPID_PUBLIC: k.publicKey, VAPID_PRIVATE: k.privateKey, VAPID_SUBJECT: 'https://example.com', ALLOW_ORIGIN: 'https://app.example' }
  const phone = (await crypto.subtle.generateKey(EC, true, ['deriveBits'])) as CryptoKeyPair
  const subscription = { endpoint: 'https://fcm.googleapis.com/fcm/send/abc', keys: { p256dh: b64u((await crypto.subtle.exportKey('raw', phone.publicKey)) as ArrayBuffer), auth: b64u(crypto.getRandomValues(new Uint8Array(16))) } }
  const post = (path: string, body: unknown, now = NOW) => handle(new Request(`https://s.example${path}`, { method: 'POST', body: JSON.stringify(body) }), env, now)
  return { env, DB, subscription, post }
}
const NOW = Date.UTC(2026, 11, 22, 8), MIN = 60_000
const item = (kind: string, at: number) => ({ id: `2026-12-22-${kind}`, at, text: 'Hey {name}, shake time.' })

describe('the reminder server', () => {
  it('saves a phone, sends when it is time, and forgets it after the last reminder', async () => {
    const { env, DB, subscription, post } = await setup(), calls: string[] = []
    const get = (async (u: string) => { calls.push(u); return new Response(null, { status: 201 }) }) as unknown as typeof fetch
    expect((await post('/subscribe', { subscription, items: [item('shake', NOW + 10 * MIN), item('morning', NOW + 5 * MIN)] })).status).toBe(204)
    expect(await sendDue(env, NOW + 4 * MIN, get)).toBe(0)
    expect(await sendDue(env, NOW + 5 * MIN, get)).toBe(1)
    expect(await sendDue(env, NOW + 6 * MIN, get)).toBe(0)
    expect(await sendDue(env, NOW + 10 * MIN, get)).toBe(1)
    expect(calls).toEqual([subscription.endpoint, subscription.endpoint])
    expect(DB.rows.size).toBe(0)
  })
  it('keeps only the push address, the times and the texts', async () => {
    const { DB, subscription, post } = await setup()
    await post('/subscribe', { subscription, name: 'Sam', weightKg: 80, items: [{ ...item('shake', NOW + MIN), kcal: 3000 }] })
    const row = [...DB.rows.values()][0]
    expect(Object.keys(row).sort()).toEqual(['auth', 'endpoint', 'id', 'items', 'next_at', 'p256dh'])
    expect(JSON.parse(row.items)).toEqual([item('shake', NOW + MIN)])
    // the keys are random letters and numbers, so they can hold anything by chance
    expect(JSON.stringify({ ...row, id: '', p256dh: '', auth: '' })).not.toMatch(/Sam|80|3000/)
  })
  it('drops a phone that is gone, and skips a reminder that is much too late', async () => {
    const { env, DB, subscription, post } = await setup()
    await post('/subscribe', { subscription, items: [item('shake', NOW + MIN), item('meal1', NOW + 300 * MIN)] })
    expect(await sendDue(env, NOW + 60 * MIN, (async () => { throw new Error('should not send') }) as unknown as typeof fetch)).toBe(0)
    expect(DB.rows.size).toBe(1)
    await sendDue(env, NOW + 300 * MIN, (async () => new Response(null, { status: 410 })) as unknown as typeof fetch)
    expect(DB.rows.size).toBe(0)
  })
  it('switches off on request, and refuses odd input', async () => {
    const { DB, subscription, post } = await setup()
    await post('/subscribe', { subscription, items: [item('shake', NOW + MIN)] })
    expect((await post('/unsubscribe', { endpoint: subscription.endpoint })).status).toBe(204)
    expect(DB.rows.size).toBe(0)
    expect((await post('/subscribe', { subscription: { ...subscription, endpoint: 'https://evil.example/x' }, items: [] })).status).toBe(400)
    expect((await post('/subscribe', { subscription: { ...subscription, keys: { p256dh: 'x', auth: 'y' } } })).status).toBe(400)
    expect((await post('/other', {})).status).toBe(404)
    for (const u of ['http://fcm.googleapis.com/x', 'https://fcm.googleapis.com.evil.example/x', 'https://fcm.googleapis.com:8080/', 'https://127.0.0.1/', 7]) expect(isPushAddress(u)).toBe(false)
    expect(isPushAddress('https://web.push.apple.com/abc')).toBe(true)
    expect(cleanItems([{ id: 'x', at: NOW, text: 'a' }, item('shake', NOW + 99 * 864e5), { ...item('shake', NOW + 1), text: 'x'.repeat(201) }, null], NOW)).toEqual([])
  })
})

describe('calendar links', () => {
  const G = 'https://calendar.google.com/calendar/ical/sam%40example.com/private-abc/basic.ics', ORIGIN = 'https://app.example'
  const setup = { REMINDERS: { idFromName: () => 0, get: () => ({ fetch: async () => new Response('phones') }) }, ALLOW_ORIGIN: ORIGIN, VAPID_SUBJECT: '' }
  const ask = (url: unknown, get: (u: string) => Response, origin = ORIGIN) => route(new Request('https://s.example/calendar', { method: 'POST', headers: { Origin: origin }, body: JSON.stringify({ url }) }), setup, (async (u: string) => get(u)) as unknown as typeof fetch)
  const ics = () => new Response('BEGIN:VCALENDAR', { headers: { 'Content-Type': 'text/calendar; charset=UTF-8' } })

  it('knows Google, Apple and Outlook, and nothing that only looks like them', () => {
    expect(linkKind(G)).toBe('google')
    expect(linkKind('https://p42-caldav.icloud.com/published/2/abc')).toBe('apple')
    expect(linkKind('https://outlook.live.com/owa/calendar/a/b/cid-c/calendar.ics')).toBe('outlook')
    expect(linkKind('https://outlook.office365.com/owa/calendar/a@b.com/c/calendar.ics')).toBe('outlook')
    for (const u of ['http://calendar.google.com/calendar/ical/x/basic.ics', 'https://calendar.google.com/calendar/u/0?cid=x', 'https://calendar.google.com.evil.example/calendar/ical/x.ics', 'https://evilicloud.com/published/2/a', 'https://calendar.google.com:8443/calendar/ical/x.ics', 'https://a@calendar.google.com/calendar/ical/x.ics', 'https://127.0.0.1/x.ics', 'nope']) expect(linkKind(u), u).toBeUndefined()
  })
  it('hands the calendar on, only to our app', async () => {
    const res = await ask(G, ics)
    expect([res.status, await res.text(), res.headers.get('Access-Control-Allow-Origin'), res.headers.get('Cache-Control')]).toEqual([200, 'BEGIN:VCALENDAR', ORIGIN, 'no-store'])
    expect((await ask(G, ics, 'https://evil.example')).status).toBe(403)
  })
  it('follows a move to the same company, never to somewhere else', async () => {
    const to = (l: string) => new Response(null, { status: 302, headers: { Location: l } }), A = 'https://p1-caldav.icloud.com/published/2/a', seen: string[] = []
    expect((await ask(A, (u) => { seen.push(u); return u === A ? to('https://p2-caldav.icloud.com/published/2/a') : ics() })).status).toBe(200)
    expect((await ask(A, (u) => { seen.push(u); return to('https://evil.example/') })).status).toBe(400)
    expect(seen.some((u) => u.includes('evil'))).toBe(false)
  })
  it('says when a link is gone, wrong or not a calendar', async () => {
    expect((await ask(G, () => new Response(null, { status: 404 }))).status).toBe(404)
    expect((await ask(G, () => new Response(null, { status: 500 }))).status).toBe(502)
    expect((await ask(G, () => new Response('<html>', { headers: { 'Content-Type': 'text/html' } }))).status).toBe(404)
    expect((await ask('https://evil.example/x.ics', ics)).status).toBe(400)
    expect((await ask(undefined, ics)).status).toBe(400)
  })
  it('keeps the inside address closed', async () => {
    expect((await route(new Request('https://s.example/due'), setup)).status).toBe(404)
    expect(await (await route(new Request('https://s.example/key'), setup)).text()).toBe('phones')
  })
})
