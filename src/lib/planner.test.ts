import { afterEach, describe, expect, it, vi } from 'vitest'
import { EMPTY_FOOD, toggleMeal, type FoodState, type Meal } from './food'
import { atTime, findSlot, fitLength, freeSpans, proposeWeek, slotSpan, clashes, type SlotAsk } from './freetime'
import { connectGoogle, dropOld, eventKey, openCalendar, syncEvents, syncExtras, type Extra, type Sent, type PlannedEvent } from './google'
import { cleanPlanner, EMPTY_PLANNER, missedFood, missedWorkout, moveSlots, withMoves, type CatchSource } from './planner'
import { weekDays } from './daytarget'
import { pushBody } from './pushsync'
import { buildSchedule, canInstallForPush, dueNow, effectiveMethods, iosVersion, isQuiet, mealTimes, planIcs, reminderChannels, startOf, type ScheduleInput } from './reminders'
import { sanitizeState } from './sanitize'
import type { Profile } from './types'

const p = { name: 'Zed', sex: 'male', age: 30, heightCm: 180, weightKg: 80, goal: 'hard', level: 'beginner', daysPerWeek: 3, meals: 3 } as Profile
// 2026-12-21 is a Monday
const src = (x: Partial<CatchSource> = {}): CatchSource => ({ logs: [], weeks: {}, moves: {}, sessions: {}, programStart: '2026-12-14', planner: { ...EMPTY_PLANNER, since: '2026-12-14', holidays: { off: [] } }, food: EMPTY_FOOD, weights: {}, ...x })
const did = (date: string) => ({ date, focus: 'Full body', deload: false, startedAt: 1, finishedAt: 2, exercises: [] })

describe('a missed workout', () => {
  it('moves to the next free day, and never puts full body two days in a row', () => {
    const s = src(), m = missedWorkout(s, p, '2026-12-22')!
    expect(m.title).toMatch(/Monday/)
    const days = weekDays({ ...s, moves: withMoves(s.moves, m.moves) }, p, '2026-12-21').days
    const on = days.filter((d) => d.focus !== 'Rest').map((d) => d.day)
    expect(on).toHaveLength(3)
    for (let k = 1; k < on.length; k++) expect(on[k] - on[k - 1]).toBeGreaterThan(1)
    expect(on.every((d) => d >= 1)).toBe(true)
  })
  it('works for every plan, on every day of the week, without losing a workout or crowding muscles', () => {
    for (const level of ['new', 'beginner', 'intermediate', 'advanced'] as const) for (const daysPerWeek of [2, 3, 4, 5, 6]) for (let t = 1; t < 7; t++) {
      const q = { ...p, level, daysPerWeek }, s = src(), today = `2026-12-${21 + t}`
      const before = weekDays(s, q, '2026-12-21').days, m = missedWorkout(s, q, today)
      if (!m) continue
      const after = weekDays({ ...s, moves: withMoves(s.moves, m.moves) }, q, '2026-12-21').days
      const want = [...m.days, ...before.filter((d) => d.day >= t && d.focus !== 'Rest')].map((d) => d.focus)
      expect(after.filter((d) => d.day >= t && d.focus !== 'Rest').map((d) => d.focus), `${level} ${daysPerWeek} ${today}`).toEqual(want)
    }
  })
  it('is quiet when it was done, before they had the app, or after a no', () => {
    expect(missedWorkout(src({ sessions: { '2026-12-21': did('2026-12-21') } }), p, '2026-12-22')).toBeUndefined()
    expect(missedWorkout(src({ planner: { ...EMPTY_PLANNER, since: '2026-12-22' } }), p, '2026-12-22')).toBeUndefined()
    const m = missedWorkout(src(), p, '2026-12-22')!
    expect(missedWorkout(src({ planner: { ...EMPTY_PLANNER, since: '2026-12-14', asked: { [m.key]: '2026-12-22' } } }), p, '2026-12-23')).toBeUndefined()
    // after yes: the workout is not open any more
    expect(missedWorkout(src({ moves: withMoves({}, m.moves) }), p, '2026-12-22')).toBeUndefined()
  })
  it('never uses a day they are not available', () => {
    const m = missedWorkout(src(), { ...p, availableDays: [0, 2, 4] }, '2026-12-22')
    for (const x of m?.moves ?? []) expect(['2026-12-23', '2026-12-25']).toContain(x.to)
  })
  it('takes the time and the calendar event along', () => {
    expect(moveSlots({ '2026-12-21': { start: '07:00', mins: 30, eventId: 'e1' }, '2026-12-23': { start: '09:00' } }, [{ from: '2026-12-23', to: '2026-12-24' }, { from: '2026-12-21', to: '2026-12-22' }]))
      .toEqual({ '2026-12-24': { start: '09:00' }, '2026-12-22': { start: '07:00', eventId: 'e1' } })
  })
})

describe('missed food', () => {
  const meal: Meal = { id: 'lunch', name: 'Lunch', kcal: 900, protein: 40, fiber: 5, produce: 1 }
  const ate = (...d: string[]): FoodState => d.reduce((f, x) => toggleMeal(f, x, meal), EMPTY_FOOD)
  it('adds food after a day with nothing ticked, for people who use the list', () => {
    expect(missedFood(src({ food: ate('2026-12-20') }), p, '2026-12-22')).toEqual({ days: 1, kcal: 250, unticked: true })
    expect(missedFood(src(), p, '2026-12-22')).toBeUndefined()
  })
  it('spreads a low day, never over 250 kcal a day', () => {
    const f = missedFood(src({ food: ate('2026-12-21') }), p, '2026-12-22')!
    expect(f.unticked).toBe(false)
    expect(f.kcal).toBeLessThanOrEqual(250)
  })
  it('never on a fat-loss plan, under 18, or before they had the app', () => {
    const food = ate('2026-12-20', '2026-12-21')
    expect(missedFood(src({ food }), { ...p, goal: 'cut' }, '2026-12-22')).toBeUndefined()
    expect(missedFood(src({ food }), { ...p, age: 16 }, '2026-12-22')).toBeUndefined()
    expect(missedFood(src({ food, planner: { ...EMPTY_PLANNER, since: '2026-12-22' } }), p, '2026-12-22')).toBeUndefined()
  })
})

describe('free time', () => {
  const D = '2026-12-22', at = (t: string) => atTime(D, t), span = (a: string, b: string) => ({ start: at(a), end: at(b) })
  const ask = (x: Partial<SlotAsk> = {}): SlotAsk => ({ date: D, busy: [], wake: '07:00', sleep: '23:00', prefer: '18:00', full: 60, now: at('06:00'), ...x })
  it('finds the gaps, also when busy times overlap', () => {
    expect(freeSpans([span('10:00', '12:00'), span('09:00', '11:00'), span('13:00', '14:00')], at('08:00'), at('15:00'))).toEqual([span('08:00', '09:00'), span('12:00', '13:00'), span('14:00', '15:00')])
  })
  it('gives a 35 minute gap a 30 minute workout', () => {
    expect(fitLength(35, 60)).toBe(30)
    expect(fitLength(50, 60)).toBe(45)
    expect(fitLength(20, 60)).toBeUndefined()
    expect(findSlot(ask({ busy: [span('07:00', '17:00'), span('17:35', '23:00')] }))).toEqual({ start: '17:05', mins: 30 })
  })
  it('keeps the usual time when it is free, and else the closest time for the whole workout', () => {
    expect(findSlot(ask())).toEqual({ start: '18:00' })
    expect(findSlot(ask({ busy: [span('18:30', '19:30')] }))).toEqual({ start: '17:30' })
    expect(findSlot(ask({ busy: [span('17:00', '19:00')] }))).toEqual({ start: '19:00' })
  })
  it('never offers a time that is over, or while they sleep', () => {
    expect(findSlot(ask({ now: at('18:02') }))).toEqual({ start: '18:05' })
    expect(findSlot(ask({ now: at('22:50') }))).toBeUndefined()
    expect(findSlot(ask({ busy: [span('07:00', '23:00')] }))).toBeUndefined()
  })
  it('an event moved over the workout clashes, and a new time is offered', () => {
    const busy = [span('17:45', '18:45')]
    expect(clashes(slotSpan(D, { start: '18:00' }, 60), busy)).toBe(true)
    expect(clashes(slotSpan(D, { start: '18:45' }, 60), busy)).toBe(false)
    const s = findSlot(ask({ busy }))!
    expect(clashes(slotSpan(D, s, 60), busy)).toBe(false)
  })
  it('plans a whole week and says which days are full', () => {
    const r = proposeWeek([D, '2026-12-24'], ask({ busy: [{ start: atTime('2026-12-24', '00:00'), end: atTime('2026-12-25', '00:00') }] }))
    expect(r.slots).toEqual({ [D]: { start: '18:00' } })
    expect(r.full).toEqual(['2026-12-24'])
  })
})

const day = (date: string, focus: 'Upper' | 'Rest' = 'Upper') => ({ date, focus, kcal: 3123, protein: 144 })
const input = (x: Partial<ScheduleInput> = {}): ScheduleInput => ({ days: [day('2026-12-22')], slots: {}, times: {}, count: 'everything', start: '18:00', meals: 3, name: 'Zed', ...x })
describe('the reminder list', () => {
  it('has the right times', () => {
    const at = Object.fromEntries(buildSchedule(input()).map((r) => [r.id, new Date(r.at).toTimeString().slice(0, 5)]))
    expect(at).toEqual({ '2026-12-22-morning': '08:00', '2026-12-22-meal1': '08:00', '2026-12-22-meal2': '14:00', '2026-12-22-meal3': '20:00', '2026-12-22-shake': '16:00', '2026-12-22-workout': '17:30' })
  })
  it('asks for the check-in on Sunday, and skips workouts that are done or on a rest day', () => {
    const ids = (x: ScheduleInput) => buildSchedule(x).map((r) => r.kind)
    expect(ids(input({ days: [day('2026-12-27', 'Rest')], count: 'workouts' }))).toEqual(['morning', 'checkin'])
    expect(ids(input({ days: [{ ...day('2026-12-22'), done: true }], count: 'workouts' }))).toEqual(['morning'])
  })
  it('is silent in quiet hours, also past midnight', () => {
    expect(isQuiet('23:00', '22:00', '07:00') && isQuiet('06:59', '22:00', '07:00')).toBe(true)
    expect(isQuiet('07:00', '22:00', '07:00') || isQuiet('12:00', '22:00', '07:00')).toBe(false)
    expect(buildSchedule(input({ times: { quietFrom: '15:00', quietTo: '18:00' } })).map((r) => r.kind)).not.toContain('shake')
  })
  it('spreads meals over the day', () => { expect(mealTimes(1, '07:00', '23:00')).toEqual(['14:00']); expect(mealTimes(5, '06:00', '22:00')).toHaveLength(5) })
  it('shows the newest one that is due', () => {
    const l = buildSchedule(input())
    expect(dueNow(l, atTime('2026-12-22', '16:10'))?.kind).toBe('shake')
    expect(dueNow(l, atTime('2026-12-22', '07:00'))).toBeUndefined()
  })
  it('shows no numbers to people under 18 or who hid them', () => {
    expect(buildSchedule(input({ plain: true })).map((r) => r.text).join(' ')).not.toMatch(/\d/)
  })
  it('puts every reminder in the calendar file with an alert', () => {
    const ics = planIcs({ ...input(), full: 60 })
    expect(ics.match(/BEGIN:VEVENT/g)).toHaveLength(6)
    expect(ics.match(/BEGIN:VALARM/g)).toHaveLength(7)
  })
})

describe('what leaves the phone', () => {
  it('is only the push address, times and texts with empty places', () => {
    const list = buildSchedule(input({ days: [day('2026-12-22'), day('2026-12-27')] })), now = atTime('2026-12-22', '06:00')
    const sub = { endpoint: 'https://fcm.googleapis.com/x', expirationTime: null, keys: { p256dh: 'a', auth: 'b' } }
    const body = pushBody(sub, list, now)
    expect(Object.keys(body)).toEqual(['subscription', 'items'])
    expect(body.items.length).toBeGreaterThan(5)
    for (const i of body.items) { expect(Object.keys(i)).toEqual(['id', 'at', 'text']); expect(i.text).toContain('{name}') }
    expect(JSON.stringify(body)).not.toMatch(/Zed|3123|144|Upper/)
    // the phone itself knows the full text
    expect(list[0].text).toMatch(/Zed/)
  })
})

describe('set-up per phone', () => {
  const ua = (v: string) => `Mozilla/5.0 (iPhone; CPU iPhone OS ${v} like Mac OS X) AppleWebKit/605.1.15`
  it('an iPhone from 16.4 is asked to install first, an older one gets calendar alerts', () => {
    const base = { push: false, standalone: false, phone: 'iphone' as const, server: true }
    expect(canInstallForPush({ ...base, ios: iosVersion(ua('18_6')) })).toBe(true)
    expect(canInstallForPush({ ...base, ios: iosVersion(ua('16_3_1')) })).toBe(false)
    expect(reminderChannels(['push'], { ...base, ios: [16, 3] }, false)[0].status).toBe('unsupported')
    expect(reminderChannels(['push'], { ...base, ios: [18, 6] }, false)[0].note).toMatch(/Home Screen/)
  })
  it('uses calendar alerts while the reminder service is off', () => {
    const c = { push: true, standalone: true, phone: 'android' as const, server: false }
    expect(effectiveMethods(['push'], c)).toEqual(['calendar'])
    expect(reminderChannels(['push'], { ...c, server: true, on: true }, false)[0].status).toBe('ready')
  })
})

describe('the week in Google Calendar', () => {
  afterEach(() => vi.unstubAllGlobals())
  const ev = (date: string): PlannedEvent => ({ date, start: '18:00', event: { uid: date, title: 'Upper workout', start: new Date(atTime(date, '18:00')), end: new Date(atTime(date, '19:00')) } })
  const setup = async (fail?: (url: string, method: string) => number | undefined, items: object[] = []) => {
    const calls: string[] = []; let n = 0
    vi.stubGlobal('window', { google: { accounts: { oauth2: { initTokenClient: (c: any) => ({ requestAccessToken: () => c.callback({ access_token: 't' }) }) } } } })
    vi.stubGlobal('fetch', async (url: string, init: RequestInit = {}) => {
      const m = init.method ?? (url.includes('/events?') ? 'LIST' : 'GET'), id = url.split('/events/')[1], bad = fail?.(url, m)
      if (!url.endsWith('fields=kind')) calls.push(id ? `${m} ${id}` : m)
      if (bad) return { ok: false, status: bad }
      return { ok: true, status: m === 'DELETE' ? 204 : 200, json: async () => (m === 'LIST' ? { items } : { id: id ?? `new${++n}` }) }
    })
    await connectGoogle('client')
    return calls
  }
  const run = async (slots: Record<string, any>, dates: string[], events: PlannedEvent[]) => { await syncEvents('ours', dates, events, () => slots, (d, x) => { slots[d] = x }); return slots }
  const [MON, TUE, WED] = ['2026-12-28', '2026-12-29', '2026-12-30']
  it('adds new workouts, moves ours, and takes ours off days that became rest days', async () => {
    const calls = await setup()
    const slots = await run({ [MON]: { start: '07:00', eventId: 'a' }, [TUE]: { start: '07:00', eventId: 'b' }, '2026-12-22': { start: '07:00', eventId: 'old' } }, [MON, TUE, WED], [ev(MON), ev(WED)])
    expect(calls).toEqual(['DELETE b', 'LIST', 'PATCH a', 'POST'])
    expect(slots).toEqual({ [MON]: { start: '18:00', eventId: 'a', synced: eventKey(ev(MON).event) }, [TUE]: { start: '07:00' }, [WED]: { start: '18:00', eventId: 'new1', synced: eventKey(ev(WED).event) }, '2026-12-22': { start: '07:00', eventId: 'old' } })
  })
  it('saving the same week again adds nothing twice', async () => {
    const calls = await setup()
    const slots = await run({}, [MON, WED], [ev(MON), ev(WED)])
    await run(slots, [MON, WED], [ev(MON), ev(WED)])
    expect(calls).toEqual(['LIST', 'POST', 'POST', 'PATCH new1', 'PATCH new2'])
  })
  it('is fine with events they deleted themselves', async () => {
    const calls = await setup((_, m) => (m === 'DELETE' || m === 'PATCH' ? 410 : undefined))
    const slots = await run({ [MON]: { start: '07:00', eventId: 'a' }, [TUE]: { start: '07:00', eventId: 'b' } }, [MON, TUE], [ev(MON)])
    expect(calls).toEqual(['DELETE b', 'PATCH a', 'POST'])
    expect(slots[MON].eventId).toBe('new1')
  })
  it('keeps what worked when it stops halfway', async () => {
    let posts = 0
    await setup((_, m) => (m === 'POST' && _.endsWith('/events') && ++posts === 2 ? 500 : undefined))
    const slots: Record<string, any> = {}
    await expect(run(slots, [MON, WED], [ev(MON), ev(WED)])).rejects.toThrow('calendar_500')
    expect(slots[MON].eventId).toBe('new1')
  })
  it('finds workouts another phone added, instead of adding them twice', async () => {
    const calls = await setup(undefined, [{ id: 'other', start: { dateTime: new Date(atTime(MON, '07:00')).toISOString() } }, { id: 'mine', start: { dateTime: new Date(atTime(WED, '07:00')).toISOString() } }])
    const slots = await run({ [TUE]: { start: '07:00', eventId: 'mine' } }, [MON, WED], [ev(MON), ev(WED)])
    expect(calls).toEqual(['LIST', 'PATCH other', 'POST']) // an event that belongs to another day here is not taken
    expect(slots[MON].eventId).toBe('other')
  })
  it('makes one calendar of its own, uses it again, and makes a new one when it is deleted', async () => {
    let calls = await setup()
    expect(await openCalendar()).toBe('new1'); expect(calls).toEqual(['POST'])
    calls = await setup(); expect(await openCalendar('mine@group')).toBe('mine@group'); expect(calls).toEqual([])
    await setup((_, m) => (m === 'LIST' ? 404 : undefined)); expect(await openCalendar('mine@group')).toBe('new1')
    await setup((_, m) => (m === 'LIST' ? 500 : undefined)); await expect(openCalendar('mine@group')).rejects.toThrow('calendar_500')
  })
  it('works only in our own calendar, and old workouts we may not reach do not stop it', async () => {
    const urls: string[] = []; await setup((u) => { urls.push(u); return undefined })
    await run({}, [MON], [ev(MON)])
    expect(urls.length).toBeGreaterThan(1); for (const u of urls) expect(u).toContain('/calendars/ours/events')
    await setup(() => 403); await dropOld(['a', 'b'])
  })
  it('says no when the permission is unticked on the Google screen', async () => {
    vi.stubGlobal('window', { google: { accounts: { oauth2: { initTokenClient: (c: any) => ({ requestAccessToken: () => c.callback({ access_token: 't', scope: 'openid' }) }) } } } })
    await expect(connectGoogle('client')).rejects.toThrow('access_denied')
  })
  it('typed events and the food plan: added once, changed, taken out, and past days stay', async () => {
    const calls = await setup(), x = (key: string, title: string): Extra => ({ key, date: key.slice(-10), event: { uid: key, title, start: new Date(atTime(MON, '09:00')), end: new Date(atTime(MON, '10:00')) } })
    const sent: Sent = {}, go = (want: Extra[], today = MON) => syncExtras('ours', want, () => sent, (k, v) => { if (v) sent[k] = v; else delete sent[k] }, today)
    await go([x(`mine:a:${MON}`, 'Dentist'), x(`food:${TUE}`, 'Eat')]); await go([x(`mine:a:${MON}`, 'Dentist'), x(`food:${TUE}`, 'Eat')])
    expect(calls).toEqual(['POST', 'POST'])
    await go([x(`mine:a:${MON}`, 'Dentist, 2nd floor')]); expect(calls.slice(2)).toEqual(['DELETE new2', 'PATCH new1'])
    await go([], WED); expect(calls).toHaveLength(4)
  })
  it('a usual time keeps following the usual time', () => {
    expect(startOf(MON, { [MON]: { start: '18:00', usual: true } }, '07:00')).toBe('07:00')
    expect(startOf(MON, { [MON]: { start: '18:00' } }, '07:00')).toBe('18:00')
    const slots = { [MON]: { start: '18:00', eventId: 'a', synced: 'k', usual: true } }
    expect(cleanPlanner({ slots }).slots).toEqual(slots)
  })
  it('is off until they say yes', () => {
    expect(cleanPlanner({}).autoCal).toBeUndefined()
    expect(cleanPlanner({ autoCal: 'yes' }).autoCal).toBeUndefined()
    expect(cleanPlanner({ autoCal: true }).autoCal).toBe(true)
  })
})

describe('saved planner data', () => {
  it('keeps what is valid and drops the rest', () => {
    expect(cleanPlanner({ times: { morning: '25:00', shake: '15:30', lead: 9999, on: ['meal', 'x'] }, slots: { '2026-12-22': { start: '18:00', mins: 30, eventId: 'a' }, bad: { start: '18:00' }, '2026-12-23': { start: 7 } }, asked: { a: '2026-12-22', b: 3 }, since: 'x', push: 'yes' }))
      .toEqual({ times: { shake: '15:30', on: ['meal'] }, slots: { '2026-12-22': { start: '18:00', mins: 30, eventId: 'a' } }, asked: { a: '2026-12-22' } })
    expect(sanitizeState({ planner: 7 }).planner).toEqual(EMPTY_PLANNER)
  })
})

afterEach(() => vi.unstubAllGlobals())
