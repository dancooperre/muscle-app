import { readFileSync } from 'node:fs'
import { describe, expect, it } from 'vitest'
import { HOLIDAYS, SEASONS, SKY, easter } from '../data/holidays'
import { weekDays, type PlanSource } from './daytarget'
import { HOLIDAY_IDS, SEASON_IDS, cleanHolidays, holidayOff, holidayOn, holidaysOff, season, seasonOn, trainOn, upcoming, type HolidayPrefs } from './holidays'
import { applyLook, cleanLook } from './look'
import { missedWorkout } from './planner'
import { EMPTY_PLANNER } from './planner'
import { EMPTY_FOOD } from './food'
import type { Profile } from './types'
import { addDays, ymd } from './week'

const p = { name: 'Zed', sex: 'male', age: 30, heightCm: 180, weightKg: 80, goal: 'lean', level: 'intermediate', daysPerWeek: 4, meals: 3 } as Profile
const src = (holidays?: HolidayPrefs, x: Partial<PlanSource> = {}) => ({ logs: [], weeks: {}, moves: {}, sessions: {}, programStart: '2026-12-07', weights: {}, food: EMPTY_FOOD, ...x, planner: { ...EMPTY_PLANNER, since: '2026-12-07', ...(holidays ? { holidays } : {}) } })
const XMAS = '2026-12-21', week = (s: PlanSource, q = p, key = XMAS) => weekDays(s, q, key).days, lifts = (d: ReturnType<typeof week>) => d.filter((x) => x.focus !== 'Rest').map((x) => x.day)

describe('the dates', () => {
  it('Easter, from the published tables', () => {
    for (const d of ['2024-03-31', '2025-04-20', '2026-04-05', '2027-03-28', '2028-04-16', '2029-04-01', '2030-04-21', '2035-03-25', '2038-04-25']) expect(ymd(easter(Number(d.slice(0, 4))))).toBe(d)
  })
  it('days that move', () => {
    for (const [d, id] of [['2026-11-26', 'thanksgiving'], ['2027-11-25', 'thanksgiving'], ['2028-11-23', 'thanksgiving'], ['2027-05-31', 'memorial'], ['2027-09-06', 'labor'], ['2027-05-09', 'mothers'], ['2027-06-20', 'fathers'], ['2026-12-24', 'xmaseve'], ['2027-07-04', 'july4']] as const) expect(holidayOn(d), d).toBe(id)
    expect(holidayOn('2026-12-23')).toBeUndefined()
  })
  it('only the big ones are off, and never when they train or say no', () => {
    expect(HOLIDAY_IDS.filter((id) => (HOLIDAYS[id] as { off?: boolean }).off)).toEqual(['newyear', 'easter', 'july4', 'thanksgiving', 'xmaseve', 'christmas'])
    expect(holidaysOff(XMAS)).toEqual([3, 4]); expect(holidaysOff(XMAS, { train: ['2026-12-24'] })).toEqual([4]); expect(holidaysOff(XMAS, { off: [] })).toEqual([])
    expect(holidayOff('2026-10-31')).toBeUndefined(); expect(holidayOff('2026-10-31', { off: ['halloween'] })).toBe('halloween')
  })
  it('the list has every holiday once, from today on', () => {
    const u = upcoming('2026-12-25'); expect(u).toHaveLength(HOLIDAY_IDS.length); expect(u[0]).toEqual({ id: 'christmas', date: '2026-12-25' }); expect(u.every((x) => x.date >= '2026-12-25')).toBe(true)
  })
})

describe('off days in the plan', () => {
  it('Christmas is off, and its workouts go to free days later that week', () => {
    const normal = lifts(week(src({ off: [] }))), days = week(src())
    expect(normal).toEqual([0, 1, 3, 4]); expect(lifts(days)).toEqual([0, 1, 5, 6])
    for (const n of [3, 4]) expect(days[n]).toMatchObject({ focus: 'Rest', off: true, holiday: true })
    expect(days[5].movedFrom).toBe(3)
  })
  it('nothing on a holiday, for every plan, and never more workouts than before', () => {
    for (const goal of ['lean', 'cut'] as const) for (const level of ['new', 'beginner', 'intermediate', 'advanced'] as const) for (const daysPerWeek of [2, 3, 4, 5, 6]) for (const key of [XMAS, '2026-11-23', '2026-12-28', '2027-03-22']) {
      const q = { ...p, goal, level, daysPerWeek }, days = week(src(), q, key), was = lifts(week(src({ off: [] }), q, key))
      for (const n of holidaysOff(key)) { expect(days[n].focus).toBe('Rest'); expect(days[n].cardio).toBeUndefined() }
      expect(lifts(days).length).toBeLessThanOrEqual(was.length)
      expect(lifts(days).filter((n) => n < holidaysOff(key)[0])).toEqual(was.filter((n) => n < holidaysOff(key)[0]))
    }
  })
  it('a week they already saved gets the holiday off too', () => {
    const s = src(undefined, { weeks: { [XMAS]: { kcalAdjust: 0, acceptedAt: 1, rest: { blocked: [], mode: 'fit', slots: [0, 1, 3, 4].map((day, k) => ({ day, src: [k] })), n: 4 } } } })
    expect(lifts(week(s))).toEqual([0, 1, 5, 6])
  })
  it('a holiday never counts as missed', () => {
    const q = { ...p, level: 'advanced', daysPerWeek: 6 } as Profile, done = Object.fromEntries(['2026-12-21', '2026-12-22', '2026-12-23'].map((d) => [d, { date: d, focus: 'Push', deload: false, startedAt: 1, finishedAt: 2, exercises: [] }]))
    expect(missedWorkout(src(undefined, { sessions: done as never }) as never, q, '2026-12-26')).toBeUndefined()
  })
  it('a workout they started that day stays, and so does one they moved there', () => {
    expect(lifts(week(src(undefined, { sessions: { '2026-12-24': { date: '2026-12-24', focus: 'Upper', deload: false, startedAt: 1, exercises: [] } as never } })))).toContain(3)
    expect(lifts(week(src(undefined, { moves: { '2026-12-22': '2026-12-24' } })))).toContain(3)
  })
  it('training anyway opens the day, or brings the next workout to it', () => {
    const on = (q: Profile, date: string) => trainOn(undefined, date, (h) => week(src(h), q), () => false)
    expect(on(p, '2026-12-24')).toEqual({ prefs: { train: ['2026-12-24'] } })
    const three = { ...p, level: 'beginner', daysPerWeek: 3 } as Profile, t = on(three, '2026-12-24')
    expect(t.from).toBe('2026-12-26')
    expect(lifts(week(src(t.prefs, { moves: { [t.from!]: '2026-12-24' } }), three))).toEqual([0, 2, 3])
  })
  it('saved choices are cleaned', () => {
    expect(cleanHolidays({ off: ['easter', 'x', 'easter'], train: ['2026-12-24', 'no', 3] })).toEqual({ off: ['easter'], train: ['2026-12-24'] })
    expect(cleanHolidays({ off: [] })).toEqual({ off: [] })
    for (const bad of [undefined, null, 3, [], {}]) expect(cleanHolidays(bad)).toBeUndefined()
  })
})

describe('the looks', () => {
  it('last a few days, then the normal look is back, in every year', () => {
    for (let y = 2026; y < 2046; y++) {
      const days = Array.from({ length: 365 }, (_, i) => seasonOn(ymd(addDays(new Date(y, 0, 1), i))))
      for (const id of SEASON_IDS) expect(days.filter((x) => x === id).length, `${id} ${y}`).toBeLessThanOrEqual(5)
      for (const id of SEASON_IDS.filter((x) => !['spring', 'patrick'].includes(x))) expect(days, `${id} ${y}`).toContain(id)
      expect(days.filter(Boolean).length).toBeLessThan(60)
    }
  })
  it('the right one on the day', () => {
    for (const [d, id] of [['2026-12-24', 'christmas'], ['2026-12-21', 'winter'], ['2027-01-01', 'newyear'], ['2027-01-03', undefined], ['2027-03-28', 'easter'], ['2027-06-21', 'summer'], ['2027-06-25', undefined], ['2027-09-22', 'autumn'], ['2027-11-25', 'thanksgiving'], ['2027-12-12', undefined]] as const) expect(seasonOn(d), d).toBe(id)
  })
  it('can be switched off, and that is saved', () => { expect(cleanLook({ festive: false })).toEqual({ festive: false }); expect(cleanLook({ festive: true })).toEqual({}); expect(() => applyLook({}, 'dark')).not.toThrow() })

  const css = readFileSync(new URL('../index.css', import.meta.url), 'utf8'), cut = css.indexOf("[data-theme='light']"), part = { dark: css.slice(0, cut), light: css.slice(cut) }
  const token = (t: 'dark' | 'light', k: string) => part[t].match(new RegExp(`--color-${k}: (#[0-9a-f]{6})`))![1]
  const rgb = (h: string) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16))
  const mix = (a: string, b: string, n: number) => '#' + rgb(a).map((x, i) => Math.round(x * n + rgb(b)[i] * (1 - n)).toString(16).padStart(2, '0')).join('')
  const lum = (h: string) => { const [r, g, b] = rgb(h).map((x) => x / 255).map((c) => (c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4)); return 0.2126 * r + 0.7152 * g + 0.0722 * b }
  const ratio = (a: string, b: string) => { const [x, y] = [lum(a), lum(b)].sort((m, n) => n - m); return (x + 0.05) / (y + 0.05) }
  it('text and the colour can be read on every background, in light and dark (AA)', () => {
    for (const id of SEASON_IDS) for (const t of ['dark', 'light'] as const) {
      const s = season(id), bg = token(t, 'bg'), on = [mix(s.sky, bg, SKY), mix('#dfeaff', bg, SKY), bg, token(t, 'surface'), token(t, 'surface2'), mix(s.color[t], token(t, 'surface'), 0.15)]
      expect(ratio(s.ink[t], s.color[t]), `${id} ${t} ink`).toBeGreaterThanOrEqual(4.5)
      for (const b of on) expect(ratio(s.color[t], b), `${id} ${t} colour on ${b}`).toBeGreaterThanOrEqual(4.5)
      for (const b of on.slice(0, 2)) for (const k of ['text', 'muted']) expect(ratio(token(t, k), b), `${id} ${t} ${k} on ${b}`).toBeGreaterThanOrEqual(4.5)
    }
    expect(Object.keys(SEASONS)).toHaveLength(12)
  })
})
