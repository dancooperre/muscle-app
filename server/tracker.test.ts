import { describe, expect, it } from 'vitest'
import { route } from './src/index'
import { lock, unlock } from './src/kroger'
import { nightsOf, wall, workoutsOf } from './src/tracker'

const ORIGIN = 'https://app.example', STATE = 'abcdefghijklmnopqrstuvwx', NOW = Date.now(), S = 'https://www.googleapis.com/auth/googlehealth.'
const base = { REMINDERS: { idFromName: () => 0, get: () => ({ fetch: async () => new Response('phones') }) }, ALLOW_ORIGIN: ORIGIN, VAPID_SUBJECT: '', APP_URL: `${ORIGIN}/app/` }
const setup = { ...base, GOOGLE_HEALTH_ID: 'our-id', GOOGLE_HEALTH_SECRET: 'our-secret' }
const ALL = ['sleep', 'health_metrics_and_measurements', 'activity_and_fitness'].map((x) => `${S}${x}.readonly`).join(' ')
type Call = { url: string; o: RequestInit }
const fake = (f: (c: Call) => Response) => { const calls: Call[] = []; return { calls, get: (async (url: string, o: RequestInit) => { calls.push({ url, o }); return f({ url, o }) }) as unknown as typeof fetch } }
const post = (path: string, body: unknown, get: typeof fetch, origin = ORIGIN) => route(new Request(`https://s.example/tracker/google${path}`, { method: 'POST', headers: { Origin: origin }, body: JSON.stringify(body) }), setup, get)
const open = (path: string, get: typeof fetch = fetch) => route(new Request(`https://s.example/tracker/google${path}`), setup, get)
const key = (e = NOW + 3e6, s = ALL) => lock({ a: 'ACCESS', r: 'REFRESH', e, s } as never, 'our-secret', 'tracker')
// the shape of Google's own example, in Chicago (6 hours behind)
const sleep = (start: string, end: string, asleep: number, meta: object = {}) => ({ sleep: { interval: { startTime: start, startUtcOffset: '-21600s', endTime: end, endUtcOffset: '-21600s' }, metadata: meta, summary: { minutesAsleep: String(asleep), minutesAwake: '31', stagesSummary: [{ type: 'DEEP', minutes: '80' }, { type: 'REM', minutes: '100' }, { type: 'LIGHT', minutes: '332' }] } } })
const date = (day: number) => ({ year: 2027, month: 1, day })

describe('reading a night', () => {
  it('uses the clock on the wall, to the minute, on the day they woke up', () => {
    expect(wall('2027-01-02T05:42:30Z', '-21600s')).toEqual({ date: '2027-01-01', time: '23:42' })
    expect(wall('2027-01-02T05:42:30Z', 'x')).toBeUndefined()
    expect(nightsOf([sleep('2027-01-02T05:42:30Z', '2027-01-02T14:45:00Z', 512, { mainSleep: true })])).toEqual([{ date: '2027-01-02', bed: '23:42', up: '08:45', mins: 512, deep: 80, rem: 100, light: 332, awake: 31 }])
  })
  it('takes the main sleep, never a nap, and leaves out what is broken', () => {
    const main = sleep('2027-01-02T06:00:00Z', '2027-01-02T12:00:00Z', 330, { mainSleep: true }), long = sleep('2027-01-02T13:00:00Z', '2027-01-02T20:00:00Z', 400), nap = sleep('2027-01-03T20:00:00Z', '2027-01-03T21:00:00Z', 50, { nap: true })
    expect(nightsOf([long, main, nap, {}, sleep('x', 'y', 300), sleep('2027-01-05T12:00:00Z', '2027-01-05T06:00:00Z', 300)]).map((n) => n.mins)).toEqual([330])
  })
  it('reads workouts with their own name and length', () => {
    const e = { interval: { startTime: '2027-01-02T00:00:00Z', startUtcOffset: '-21600s', endTime: '2027-01-02T01:00:00Z', endUtcOffset: '-21600s' }, exerciseType: 'RUNNING', displayName: 'Run', activeDuration: '1800.5s', metricsSummary: { averageHeartRateBeatsPerMinute: '141' } }
    expect(workoutsOf([{ exercise: e }, {}])).toEqual([{ date: '2027-01-01', at: '18:00', name: 'Run', mins: 30, avg: 141 }])
  })
})

describe('the watch part of the server', () => {
  it('is not there without our keys, and only answers our app', async () => {
    const { calls, get } = fake(() => Response.json({}))
    expect((await route(new Request(`https://s.example/tracker/google/start?state=${STATE}`), base, get)).status).toBe(404)
    expect((await post('/read', { key: await key(), from: '2027-01-01', to: '2027-01-02' }, get, 'https://evil.example')).status).toBe(403)
    expect(calls).toHaveLength(0)
  })
  it('asks to read three things, and under 18 only sleep', async () => {
    const to = async (q: string) => new URL((await open(`/start?state=${STATE}${q}`)).headers.get('Location')!)
    const all = await to('')
    expect([all.origin, all.searchParams.get('scope'), all.searchParams.get('access_type'), all.searchParams.get('redirect_uri')]).toEqual(['https://accounts.google.com', ALL, 'offline', 'https://s.example/tracker/google/back'])
    expect(all.href).not.toMatch(/writeonly|our-secret/)
    expect((await to('&only=sleep')).searchParams.get('scope')).toBe(`${S}sleep.readonly`)
  })
  it('hands the key over locked, and says so when sleep was unticked', async () => {
    const back = async (scope: string) => { const { get } = fake(() => Response.json({ access_token: 'ACCESS', refresh_token: 'REFRESH', expires_in: 3600, scope })); return (await open(`/back?state=${STATE}&code=abc`, get)).headers.get('Location')! }
    const good = await back(ALL)
    expect(good.startsWith(`${ORIGIN}/app/#/tracker?state=${STATE}&key=`)).toBe(true)
    expect(good).not.toMatch(/ACCESS|REFRESH/)
    const k = new URLSearchParams(good.split('?')[1]).get('key')
    expect(await unlock(k, 'our-secret', 'tracker')).toMatchObject({ a: 'ACCESS', r: 'REFRESH' })
    expect(await unlock(k, 'our-secret')).toBeUndefined() // never good for Kroger
    expect(await back(ALL.split(' ').slice(1).join(' '))).toContain('no=sleep')
  })
  it('gets everything of the days it was asked for', async () => {
    const { calls, get } = fake(({ url }) => Response.json(url.endsWith(':rollUp') ? { rollupDataPoints: [{ startTime: '2027-01-02T18:30:00Z', ...(url.includes('/steps/') ? { steps: { countSum: '640' } } : { heartRate: { beatsPerMinuteAvg: 88.4 } }) }, { startTime: '2027-01-02T19:00:00Z' }] } : url.includes('/sleep/') ? { dataPoints: [sleep('2027-01-02T05:42:30Z', '2027-01-02T14:45:00Z', 512)] }
      : url.includes('/daily-resting') ? { dataPoints: [{ dailyRestingHeartRate: { date: date(2), beatsPerMinute: '54' } }] } : url.includes('/daily-heart') ? { dataPoints: [{ dailyHeartRateVariability: { date: date(2), averageHeartRateVariabilityMilliseconds: 48.6 } }] }
        : url.includes('/heart-rate/') ? { rollupDataPoints: [{ civilStartTime: { date: date(2) }, heartRate: { beatsPerMinuteAvg: 71.2, beatsPerMinuteMin: 48, beatsPerMinuteMax: 152 } }] } : url.includes('/steps/') ? { rollupDataPoints: [{ civilStartTime: { date: date(2) }, steps: { countSum: '8430' } }] } : {}))
    const x = await (await post('/read', { key: await key(), from: '2026-12-10', to: '2027-01-02' }, get)).json()
    expect(x.nights[0].mins).toBe(512)
    expect(x.days).toEqual([{ date: '2027-01-02', rest: 54, hrv: 49, avg: 71, low: 48, high: 152, steps: 8430 }])
    expect(x.missing).toEqual([]); expect(x.key).toBeUndefined()
    expect(new URL(calls.find((c) => c.url.includes('/sleep/'))!.url).searchParams.get('filter')).toBe('sleep.interval.civil_end_time >= "2026-12-10" AND sleep.interval.civil_end_time < "2027-01-03"')
    // half hours of the last 7 days, and a day more on both sides for the time zone
    expect(x.parts).toEqual([{ t: Date.parse('2027-01-02T18:30:00Z') / 1000, h: 88, s: 640 }])
    expect(x.since).toBe(Date.parse('2026-12-26') / 1000)
    expect(JSON.parse(calls.find((c) => c.url.endsWith('/heart-rate/dataPoints:rollUp'))!.o.body as string)).toEqual({ range: { startTime: '2026-12-26T00:00:00.000Z', endTime: '2027-01-04T00:00:00.000Z' }, windowSize: '1800s' })
    // at most 14 days at once
    expect(calls.filter((c) => c.url.includes('/heart-rate/') && c.url.endsWith(':dailyRollUp')).map((c) => JSON.parse(c.o.body as string).range.end.date)).toEqual([{ year: 2026, month: 12, day: 24 }, date(3)])
  })
  it('gives the heart rate of every minute of one day', async () => {
    const a = Date.parse('2027-01-02T06:00:00Z') / 1000, { calls, get } = fake(() => Response.json({ rollupDataPoints: [{ startTime: '2027-01-02T06:01:00Z', heartRate: { beatsPerMinuteAvg: 61.6 } }, { startTime: '2027-01-02T06:02:00Z' }] }))
    expect(await (await post('/minutes', { key: await key(), a, b: a + 86400 }, get)).json()).toEqual({ beats: [[a + 60, 62]] })
    expect(JSON.parse(calls[0].o.body as string)).toMatchObject({ windowSize: '60s', range: { startTime: '2027-01-02T06:00:00.000Z', endTime: '2027-01-03T06:00:00.000Z' } })
    expect((await post('/minutes', { key: await key(), a, b: a + 3 * 86400 }, get)).status).toBe(400)
    expect((await post('/minutes', { key: await key(NOW + 3e6, `${S}sleep.readonly`), a, b: a + 60 }, get)).status).toBe(403)
    expect((await post('/minutes', { key: 'x', a, b: a + 60 }, get)).status).toBe(401)
    expect(calls).toHaveLength(1)
  })
  it('asks only for what was allowed, renews an old key, and keeps going when one kind fails', async () => {
    const { calls, get } = fake(({ url }) => (url.includes('/token') ? Response.json({ access_token: 'NEW', expires_in: 3600 }) : url.includes('/sleep/') ? Response.json({ dataPoints: [sleep('2027-01-02T05:42:30Z', '2027-01-02T14:45:00Z', 512)] }) : new Response(null, { status: 500 })))
    const x = await (await post('/read', { key: await key(NOW - 1, `${S}sleep.readonly ${S}activity_and_fitness.readonly`), from: '2027-01-01', to: '2027-01-02' }, get)).json()
    expect(x.nights).toHaveLength(1); expect([...x.missing].sort()).toEqual(['heart', 'heart line', 'hrv', 'rest', 'step line', 'steps', 'workouts'])
    expect(calls.some((c) => c.url.includes('heart-rate'))).toBe(false)
    expect(await unlock(x.key, 'our-secret', 'tracker')).toMatchObject({ a: 'NEW', r: 'REFRESH' })
  })
  it('asks to sign in again when Google ended it, and never calls a failure "no sleep"', async () => {
    const ask = (status: number) => fake(() => new Response(null, { status })).get, body = { key: await key(), from: '2027-01-01', to: '2027-01-02' }
    expect((await post('/read', body, ask(401))).status).toBe(401)
    expect((await post('/read', body, ask(500))).status).toBe(502)
    expect((await post('/read', { ...body, from: '2026-01-01' }, ask(200))).status).toBe(400)
    expect((await post('/read', { ...body, key: 'x'.repeat(60) }, ask(200))).status).toBe(401)
  })
  it('takes the permission away at Google', async () => {
    const { calls, get } = fake(() => new Response())
    expect(await (await post('/stop', { key: await key() }, get)).json()).toEqual({ gone: true })
    expect([calls[0].url, calls[0].o.body]).toEqual(['https://oauth2.googleapis.com/revoke', 'token=REFRESH'])
  })
})
