import { describe, expect, it } from 'vitest'
import { cardFor, dayRows } from './glance'
import { buildSchedule, type ScheduleInput } from './reminders'
import { EMPTY_FOOD, type FoodState } from './food'
import { streakOf, streakText, type StreakSource } from './streak'
import { addDays, parseYmd, ymd } from './week'

const meal = { kcal: 0, protein: 0 }
const src = (dates: string[], more: Partial<StreakSource> = {}): StreakSource => ({ sessions: {}, logs: [], checks: {}, planner: {}, food: { days: Object.fromEntries(dates.map((d) => [d, { meals: { lunch: meal }, log: [] }])) } as Pick<FoodState, 'days'>, ...more })
const D = (n: number) => ymd(addDays(parseYmd('2027-01-11'), n)) // a Monday with no holidays around it

describe('the streak', () => {
  it('starts at 0 and counts each day once', () => {
    expect(streakOf(src([]), D(0))).toEqual({ now: 0, best: 0, today: false, last: false })
    expect(streakOf(src([D(0), D(1), D(2)]), D(2))).toEqual({ now: 3, best: 3, today: true, last: false })
  })
  it('rest days never break it, also for someone who only logs 2 workouts a week', () => {
    const lift = (date: string, i: number) => ({ id: `l${i}`, date, lift: { what: 'Upper' } })
    const logs = [0, 3, 7, 10, 14].map((n, i) => lift(D(n), i)) as never
    expect(streakOf(src([], { logs }), D(17))).toMatchObject({ now: 5, last: false })
  })
  it('two things on one day are one day', () => {
    const logs = [{ id: 'a', date: D(0), lift: { what: 'Upper' } }, { id: 'b', date: D(0), lift: { what: 'Lower' } }] as never
    expect(streakOf(src([D(0)], { logs, checks: { [D(0)]: { sleep: 'good' } } }), D(0)).now).toBe(1)
  })
  it('says when today is the last day, then starts over and keeps the best', () => {
    const s = src([D(0), D(1)])
    expect(streakOf(s, D(4))).toMatchObject({ now: 2, last: false }); expect(streakOf(s, D(5))).toMatchObject({ now: 2, last: true })
    expect(streakOf(s, D(6))).toEqual({ now: 0, best: 2, today: false, last: false })
    expect(streakOf(src([D(0), D(1), D(6)]), D(6))).toMatchObject({ now: 1, best: 2 })
  })
  it('holidays they have off are not counted', () => {
    const s = src(['2026-12-22'])
    expect(streakOf(s, '2026-12-28')).toMatchObject({ now: 1, last: true }) // 23, 26 and 27 are quiet, 24 and 25 are off
    expect(streakOf({ ...s, planner: { holidays: { off: [] } } }, '2026-12-28').now).toBe(0)
  })
  it('an empty day and a day in the future do not count', () => {
    expect(streakOf({ ...src([D(3)]), food: { days: { [D(0)]: { meals: {}, log: [] }, [D(3)]: { meals: { lunch: meal }, log: [] } } } } as StreakSource, D(0)).now).toBe(0)
  })
  it('nights, workouts and meals filled in for earlier days count for the day they were typed', () => {
    const now = parseYmd(D(8)).getTime() + 12 * 3600_000, id = `${now.toString(36)}abcd`
    const nights = Object.fromEntries([1, 2, 3, 4, 5, 6, 7, 8].map((n) => [D(n), { hours: 8, on: D(8) }]))
    const logs = [{ id, date: D(0), lift: { what: 'Upper' } }] as never
    const food = { days: { [D(7)]: { meals: { lunch: { ...meal, at: now } }, log: [] } } } as never
    expect(streakOf(src([], { checks: nights, logs, food }), D(8))).toMatchObject({ now: 1, best: 1, today: true })
  })
  it('nights saved before we knew when they were typed do not count, and a daily check does', () => {
    const checks = { [D(0)]: { hours: 8 }, [D(1)]: { bed: '22:00', up: '06:00', hours: 7.5 }, [D(2)]: { hours: 8, sleep: 'good' as const } }
    expect(streakOf(src([], { checks }), D(2)).now).toBe(1)
  })
  it('nothing before the day they set up the app counts', () => {
    expect(streakOf(src([D(0), D(1), D(2), D(3)], { planner: { since: D(2) } }), D(3))).toMatchObject({ now: 2, best: 2 })
  })
  it('a weigh-in counts for the day it was typed, and the weight from the first questions does not', () => {
    const planner = { since: D(0) }, w = { [D(0)]: 80, [D(1)]: 80 }
    expect(streakOf(src([], { planner, weights: { [D(0)]: 80 } }), D(0)).now).toBe(0)
    expect(streakOf(src([], { planner, weights: w }), D(1))).toMatchObject({ now: 1, today: true }) // saved before we knew when
    expect(streakOf(src([], { planner, weights: w, weighOn: { [D(0)]: D(0), [D(1)]: D(1) } }), D(1)).now).toBe(2)
    expect(streakOf(src([], { planner, weights: { ...w, [D(2)]: 80 }, weighOn: { [D(0)]: D(3), [D(1)]: D(3), [D(2)]: D(3) } }), D(3)).now).toBe(1)
    expect(streakOf(src([D(1)], { planner, weights: w }), D(1)).now).toBe(1)
  })
  it('never blames anyone', () => {
    for (const s of [{ now: 0, best: 9 }, { now: 0, best: 0 }, { now: 4, best: 9, last: true }, { now: 1, best: 9, today: true }, { now: 4, best: 4 }]) expect(streakText({ today: false, last: false, ...s })).not.toMatch(/lost|broke|fail|miss|shame/i)
  })
})

describe('today outside the app', () => {
  const meals = [{ id: 'breakfast', name: 'Breakfast' }, { id: 'lunch', name: 'Lunch' }]
  it('says what is left, with no numbers about food or weight', () => {
    const rows = dayRows({ focus: 'Upper' }, { meals: { breakfast: meal as never }, log: [] }, meals)
    expect(cardFor(rows, { now: 5 })).toEqual({ title: '5-day streak', body: '1 of 4 done. Left today: Upper workout, lunch, shake.' })
    expect(cardFor(dayRows({ focus: 'Rest' }, undefined, [])).title).toBe('Today')
    expect(cardFor(rows.map((r) => ({ ...r, done: true }))).body).toBe('All done for today. Nice work.')
  })
})

describe('reminders for meals, the shake and the streak', () => {
  const input: ScheduleInput = { days: [{ date: D(0), focus: 'Rest', kcal: 2800, protein: 150 }, { date: D(1), focus: 'Rest', kcal: 2800, protein: 150 }], slots: {}, times: { on: ['meal', 'shake', 'streak'] }, count: 'all' as never, start: '18:00', meals: 3, name: 'Sam' }
  it('names the meal and skips what they had', () => {
    const all = buildSchedule(input).filter((r) => r.id.startsWith(D(0))).map((r) => r.text)
    expect(all).toContain('Hey Sam, did you have your breakfast? One tap logs it.'); expect(all).toHaveLength(4)
    const some = buildSchedule({ ...input, had: { [D(0)]: ['breakfast', 'shake'] } })
    expect(some.filter((r) => r.id.startsWith(D(0))).map((r) => r.id)).toEqual([`${D(0)}-meal2`, `${D(0)}-meal3`])
    expect(some.filter((r) => r.id.startsWith(D(1)))).toHaveLength(4)
  })
  it('sends only empty places to the server', () => {
    const r = buildSchedule({ ...input, streak: { n: 12, dates: [D(0)] } }), s = r.filter((x) => x.kind === 'streak')
    expect(s).toHaveLength(1); expect(s[0].text).toContain('12-day streak'); expect(r.every((x) => !/Sam|12|breakfast/.test(x.template))).toBe(true)
  })
  it('EMPTY_FOOD has no streak', () => expect(streakOf(src([], { food: EMPTY_FOOD }), D(0)).now).toBe(0))
})
