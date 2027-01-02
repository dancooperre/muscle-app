import { beforeEach, describe, expect, it, vi } from 'vitest'
import { asksFirst, cleanChecks, isBadDay, type DayCheck } from './daycheck'
import { exactText, hoursBetween, hoursText, okHours, shortHours } from './sleep'
import { activeDays } from './streak'
import { addAnswer, cleanAllNumbers, cleanTracker, seenDays, connectUrl, endTracker, isDue, mayConnect, minuteDays, nightsInto, otherNight, readMinutes, rangeFor, readTracker, setTrackerTest, takeNight, takeTrackerKey, trackerKey, trackerOn, withoutTracker, type Answer, type Tracker } from './tracker'
import { parseYmd } from './week'
import { useStore } from '../store'

const box = new Map<string, string>()
beforeEach(() => { box.clear(); vi.stubGlobal('localStorage', { getItem: (k: string) => box.get(k) ?? null, setItem: (k: string, v: string) => void box.set(k, v), removeItem: (k: string) => void box.delete(k) }) })
const NOW = new Date(2027, 0, 2, 9).getTime(), none: Tracker = { with: 'google', days: {} }
const said: Answer = { nights: [{ date: '2027-01-02', bed: '23:42', up: '08:45', mins: 512, deep: 80 }], days: [{ date: '2027-01-02', rest: 54, steps: 900 }], workouts: [{ date: '2027-01-02', at: '07:00', name: 'Run', mins: 30 }] }
const signIn = () => { const u = new URL(connectUrl(false, NOW)); expect(takeTrackerKey(u.searchParams.get('state'), 'locked', NOW)).toBe('in') }

describe('exact sleep', () => {
  it('says hours and minutes, and keeps halves the way they were', () => {
    expect([hoursText(512 / 60), hoursText(7.5), hoursText(8), exactText(7.5), exactText(8)]).toEqual(['8 h 32 min', '7½ hours', '8 hours', '7 h 30 min', '8 h'])
    expect([shortHours(512 / 60), shortHours(7.5), shortHours(485 / 60)]).toEqual(['8:32', '7.5', '8:05'])
    for (let m = 0; m <= 960; m++) expect(okHours(m / 60)).toBe(true)
    expect(okHours(7.123)).toBe(false); expect(okHours(17)).toBe(false)
  })
  it('puts a night in the daily check, and it survives saving', () => {
    const c = nightsInto({ '2027-01-02': { sore: 'some' } }, addAnswer(none, said, false, NOW), '2027-01-02')
    expect(c['2027-01-02']).toEqual({ sore: 'some', bed: '23:42', up: '08:45', hours: 512 / 60, by: 'google' })
    expect(cleanChecks(JSON.parse(JSON.stringify(c)))).toEqual(c)
  })
  it('never writes over what they typed, and offers it', () => {
    const mine: DayCheck = { hours: 8 }, t = addAnswer(none, said, false, NOW)
    expect(nightsInto({ '2027-01-02': mine }, t, '2027-01-02')['2027-01-02']).toBe(mine)
    const n = otherNight(mine, t, '2027-01-02')!
    expect(takeNight(mine, n)).toMatchObject({ hours: 512 / 60, by: 'google' })
  })
  it('a short night of the watch changes nothing until they say so', () => {
    const c: DayCheck = { hours: 4.2, by: 'google' }
    expect([isBadDay(c, 30), asksFirst(c, 30)]).toEqual([false, true])
    expect([isBadDay({ ...c, ok: true }, 30), asksFirst({ ...c, ok: true }, 30)]).toEqual([true, false])
    expect(isBadDay({ ...c, ok: true, full: true }, 30)).toBe(false)
    expect(isBadDay({ ...c, sore: 'very' }, 30)).toBe(true) // they said that themselves
    expect(isBadDay({ hours: 4 }, 30)).toBe(true)
  })
  it('does not count for the streak', () => {
    const checks = nightsInto({}, addAnswer(none, said, false, NOW), '2027-01-02')
    expect(activeDays({ sessions: {}, logs: [], food: { days: {} }, checks, planner: {} }).size).toBe(0)
  })
})

describe('the store', () => {
  it('a night they change is theirs, and disconnecting deletes the rest', () => {
    const s = useStore.getState
    useStore.setState({ profile: { age: 30 }, checks: { '2027-01-01': { hours: 7 } }, tracker: none })
    s().addTracked({ nights: [{ date: '2026-12-30', bed: '23:00', up: '07:00', mins: 440 }, { date: '2026-12-31', bed: '23:00', up: '07:00', mins: 451 }] })
    s().setCheck('2026-12-31', { ...s().checks['2026-12-31'], hours: 7 })
    expect(s().checks['2026-12-31'].by).toBeUndefined()
    s().dropTracker(true)
    expect(s().tracker).toBeUndefined(); expect(Object.keys(s().checks).sort()).toEqual(['2026-12-31', '2027-01-01'])
  })
  it('keeps the answers about the day when a night is deleted', () => {
    expect(withoutTracker({ a: { hours: 7.2, by: 'google', on: '2027-01-01' }, b: { hours: 7.2, by: 'google', sleep: 'good' }, c: { hours: 7 } })).toEqual({ b: { sleep: 'good' }, c: { hours: 7 } })
  })
})

describe('the connection', () => {
  it('is open from 18, and under 18 only with the test link', () => { expect([trackerOn(), mayConnect({ age: 18 }), mayConnect({ age: 17 }), mayConnect({})]).toEqual([true, true, false, false]); setTrackerTest(true); expect(mayConnect({ age: 17 })).toBe(true) })
  it('looks again after 15 minutes', () => { expect([isDue({ ...none, at: NOW - 14 * 6e4 }, NOW), isDue({ ...none, at: NOW - 16 * 6e4 }, NOW), isDue({ ...none, at: 0, out: true }, NOW)]).toEqual([false, true, false]) })
  it('gets every minute of one day at a time, on the clock of the phone', async () => {
    signIn()
    const day = parseYmd('2027-01-02').getTime(), now = day + 10 * 36e5 + 5000, asked: any[] = []
    const get = (async (_u: string, o: RequestInit) => { const b = JSON.parse(o.body as string); asked.push(b); return Response.json({ beats: [[day / 1000 + 61 * 60, 58], [day / 1000 + 9 * 3600, 90]] }) }) as unknown as typeof fetch
    const got = await readMinutes(['2027-01-02', '2027-01-03'], now, get)
    expect(asked).toEqual([{ key: expect.any(String), a: day / 1000, b: day / 1000 + 36000 }])
    expect([got['2027-01-02'].length, got['2027-01-02'][61], got['2027-01-02'][540], got['2027-01-02'][0]]).toEqual([1440, 58, 90, null])
    const t = addAnswer(none, { fine: got }, false, now)
    expect(t.days['2027-01-02'].fine![61]).toBe(58); expect(addAnswer(none, { fine: got }, true, now).days).toEqual({})
    expect(minuteDays(t, new Date(now))).toHaveLength(7) // today and yesterday are always asked again
    expect(await readMinutes(['2027-01-02'], now, (async () => new Response(null, { status: 502 })) as unknown as typeof fetch)).toEqual({})
  })
  it('keeps the minutes of 7 days', () => {
    const days = Object.fromEntries(Array.from({ length: 12 }, (_, n) => [`2027-01-${String(n + 1).padStart(2, '0')}`, { fine: Array(1440).fill(60) }])), c = cleanTracker({ with: 'google', days: { ...days, '2027-01-20': { fine: [60] } } })!
    expect(Object.values(c.days).filter((d) => d.fine)).toHaveLength(7); expect(c.days['2027-01-20']).toBeUndefined()
  })
  it('asks for sleep only under 18, and keeps only the times', () => {
    expect(connectUrl(true, NOW)).toContain('only=sleep'); expect(connectUrl(false, NOW)).not.toContain('only=')
    expect(addAnswer(none, said, true, NOW).days).toEqual({ '2027-01-02': { night: { bed: '23:42', up: '08:45', mins: 512 } } })
  })
  it('looks back 30 days first, then from two days before the last time', () => {
    const now = new Date(NOW)
    expect(rangeFor(undefined, now)).toEqual({ from: '2026-12-04', to: '2027-01-02' })
    expect(rangeFor({ ...none, at: NOW }, now).from).toBe('2026-12-31')
    expect(rangeFor({ ...none, at: NOW - 200 * 864e5 }, now).from).toBe('2026-12-04')
  })
  it('sends the key and the days and nothing else, and takes a new key', async () => {
    signIn()
    let sent: any
    const r = await readTracker(none, new Date(NOW), (async (_: string, o: RequestInit) => { sent = JSON.parse(o.body as string); return Response.json({ ...said, key: 'newer' }) }) as unknown as typeof fetch)
    expect(Object.keys(sent).sort()).toEqual(['from', 'key', 'to']); expect(r.ok && 'key' in r.data).toBe(false); expect(trackerKey()).toBe('newer')
  })
  it('a key that ended is dropped, a busy server is not the same', async () => {
    signIn()
    expect(await readTracker(none, new Date(NOW), (async () => new Response(null, { status: 502 })) as unknown as typeof fetch)).toEqual({ ok: false, why: 'busy' })
    expect(trackerKey()).toBe('locked')
    expect(await readTracker(none, new Date(NOW), (async () => new Response(null, { status: 401 })) as unknown as typeof fetch)).toEqual({ ok: false, why: 'signin' })
    expect(trackerKey()).toBeUndefined()
  })
  it('disconnecting always takes the key off the phone', async () => {
    signIn()
    expect(await endTracker((async () => { throw new Error('offline') }) as unknown as typeof fetch)).toBe(false)
    expect(trackerKey()).toBeUndefined()
  })
  it('drops what is damaged', () => {
    expect(cleanTracker({ with: 'x' })).toBeUndefined()
    expect(cleanTracker({ with: 'google', days: { '2027-01-01': { rest: 900, steps: 5 }, bad: { rest: 50 }, '2027-01-02': { night: { bed: '9', up: '07:00', mins: 3 } } } })).toEqual({ with: 'google', days: { '2027-01-01': { steps: 5 } } })
  })
})

describe('typed by hand', () => {
  it('needs no watch, and goes before the watch', () => {
    const t = addAnswer(none, said, false, NOW), c = { '2027-01-02': { hours: 482 / 60, bed: '22:41', up: '07:03' } }
    expect(seenDays(undefined, { '2027-01-01': { rest: 57 } }, c)).toEqual([{ date: '2027-01-02', ...c['2027-01-02'] }, { date: '2027-01-01', rest: 57 }])
    expect(seenDays(t, { '2027-01-02': { rest: 57 } }, c)[0]).toMatchObject({ rest: 57, steps: 900, bed: '22:41', hours: 482 / 60 })
  })
  it('counts the night to the minute, less 15 minutes to fall asleep', () => expect(hoursBetween('22:41', '07:03')).toBeCloseTo(487 / 60, 9))
  it('keeps only real numbers on real days', () => {
    expect(cleanAllNumbers({ '2020-12-30': { rest: 900, steps: 10, x: 1 }, '2999-01-01': { rest: 60 }, '2020-12-31': { hrv: 'a' }, no: { rest: 60 } })).toEqual({ '2020-12-30': { steps: 10 } })
  })
})
