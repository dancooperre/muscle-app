import { describe, expect, it } from 'vitest'
import { atTime } from './freetime'
import { cleanPlanner } from './planner'
import { buildSchedule } from './reminders'
import { bedsByEvening, cleanNights, cleanStarts, comingNight, nightsFor, nightTip, steadyText, usualNeed, type NightAsk, type SleepStart } from './sleepplan'
import { needFor } from './sleep'

// 2026-12-21 is a Monday
const WEEK = [21, 22, 23, 24, 25, 26, 27].map((d) => `2026-12-${d}`)
const s = (x: Partial<SleepStart>): SleepStart => ({ id: 'a', kind: 'work', days: [0, 1, 2, 3, 4], start: '09:00', ready: 60, home: 60, ...x })
const make = (x: Partial<NightAsk>) => nightsFor({ dates: WEEK, wake: '07:00', age: 30, ...x })

describe('the sleep schedule', () => {
  it('keeps the same times when nothing starts early', () => {
    const l = make({ starts: [s({})] })
    expect(new Set(l.map((n) => `${n.bed} ${n.wake} ${n.hours}`))).toEqual(new Set(['-75 420 8']))
    expect(steadyText(l)).toMatch(/close together/)
  })
  it('gets up early for work, and at most an hour later on free days', () => {
    const l = make({ starts: [s({ start: '06:00' })] })
    expect(l[0]).toMatchObject({ wake: 300, bed: -195, hours: 8, early: true, short: false, why: ['Work starts at 6 AM.'] })
    expect(l[5]).toMatchObject({ wake: 360 })
    expect(usualNeed([s({ start: '06:00' }), s({ days: [5], start: '05:00' })])).toBe(300)
  })
  it('gives a teen enough sleep before school and early practice, and up to 2 hours extra at the weekend', () => {
    const l = make({ age: 15, wake: '09:00', starts: [s({ kind: 'school', start: '08:00' }), s({ id: 'b', kind: 'sport', days: [1], start: '06:00', ready: 45 })] })
    expect(l[0]).toMatchObject({ wake: 420, hours: 9 })
    expect(l[1]).toMatchObject({ wake: 315, hours: 9, why: ['Sport starts at 6 AM.'] })
    expect(l[5].wake).toBe(540)
    expect(nightTip(l[1], l[0])).toMatch(/15 to 30 minutes earlier/)
  })
  it('moves bedtime after a late game, and lets them sleep in only when the morning is free', () => {
    const game = s({ id: 'b', kind: 'sport', days: [4], start: '20:00', end: '23:00' })
    const free = make({ starts: [game] })[5]
    expect(free).toMatchObject({ bed: 0, wake: 480, late: true, short: false })
    const busy = make({ starts: [game, s({ days: [5], start: '06:00' })] })[5]
    expect(busy).toMatchObject({ bed: 0, wake: 300, hours: 5, short: true })
    expect(nightTip(busy)).toMatch(/nap/)
  })
  it('puts sleep after a night shift', () => {
    const l = make({ starts: [s({ days: [0, 1], start: '22:00', end: '06:00' })] })
    expect(l[1]).toMatchObject({ day: true, bed: 420, wake: 915, hours: 8 })
    expect(l[0].day).toBeUndefined()
    expect(l[3].day).toBeUndefined()
  })
  it('uses the calendar: early and late events, but not all-day or finished ones', () => {
    const at = (d: string, a: string, b: string, e = d) => ({ start: atTime(d, a), end: atTime(e, b) })
    const l = make({ busy: [at(WEEK[1], '06:30', '07:30'), at(WEEK[2], '21:00', '01:00', WEEK[3]), at(WEEK[4], '00:00', '23:00'), at(WEEK[5], '15:00', '16:00')] })
    expect(l[1]).toMatchObject({ wake: 330, cal: true, early: true, why: ['Your calendar starts at 6:30 AM.'] })
    expect(l[3]).toMatchObject({ bed: 120, wake: 480, late: true, cal: true })
    for (const k of [0, 2, 4, 5, 6]) expect(l[k], WEEK[k]).toMatchObject({ bed: -75, wake: 420 })
  })
  it('counts their own early or late workout', () => {
    const l = make({ workouts: { [WEEK[0]]: { start: '06:00', mins: 60 }, [WEEK[2]]: { start: '22:00', mins: 60 } } })
    expect(l[0].wake).toBe(315); expect(l[3].bed).toBe(0); expect(l[1].wake).toBe(420)
  })
  it('never plans less sleep than a normal night, for any age, when nothing is in the way', () => {
    for (const age of [10, 15, 30, 62, 70]) for (const start of ['05:00', '07:15', '08:00', '12:00']) for (const n of make({ age, starts: [s({ start })] })) expect(n.hours, `${age} ${start}`).toBeGreaterThanOrEqual(needFor(age).min)
  })
  it('follows the bedtime they picked, as long as it is enough sleep', () => {
    expect(make({ sleep: '23:30' })[0]).toMatchObject({ bed: -30, wake: 420 })
    expect(make({ sleep: '02:00' })[0]).toMatchObject({ bed: -15, hours: 7, short: false })
    expect(make({ sleep: '23:30', starts: [s({ start: '06:00' })] })[0]).toMatchObject({ bed: -150, wake: 300 })
  })
  it('knows which night comes next, and reminds before that bedtime', () => {
    const l = make({ starts: [s({ days: [1], start: '06:00' })] })
    expect(comingNight(l, new Date(2026, 11, 21, 20))!.date).toBe(WEEK[1])
    expect(comingNight(l, new Date(2026, 11, 22, 1))!.date).toBe(WEEK[1])
    const list = buildSchedule({ days: [{ date: WEEK[0], focus: 'Rest', kcal: 1, protein: 1 }], slots: {}, times: { on: ['bed'], sleep: '23:00' }, count: 'everything', start: '18:00', meals: 3, beds: bedsByEvening(l) })
    expect(new Date(list[0].at)).toEqual(new Date(2026, 11, 21, 20, 15))
  })
  it('uses saved nights when the calendar is not open, and keeps only good data', () => {
    expect(make({ kept: { [WEEK[1]]: { bed: -180, wake: 330 } } })[1]).toMatchObject({ bed: -180, wake: 330, hours: 8.5 })
    expect(cleanStarts([s({}), { ...s({}), start: '25:00' }, { ...s({}), days: [] }, { ...s({}), kind: 'x' }, null])).toEqual([s({})])
    expect(cleanNights({ [WEEK[1]]: { bed: -180, wake: 330 }, x: { bed: 1, wake: 2 }, [WEEK[2]]: { bed: 300, wake: 200 } })).toEqual({ [WEEK[1]]: { bed: -180, wake: 330 } })
    expect(cleanPlanner({ starts: [s({})], nights: {} }).starts).toEqual([s({})])
    expect(cleanPlanner({})).not.toHaveProperty('starts')
  })
})
