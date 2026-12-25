import { describe, expect, it } from 'vitest'
import { EMPTY_PLANNER, type PlannerState } from './planner'
import type { Profile } from './types'
import { kgToLb, lbToKg } from './units'
import { cleanVest, roundVest, vestClosed, vestDay, vestMax, vestRace, vestShown, vestWeek } from './vest'
import { addDays, parseYmd, ymd, type DayPlan } from './week'

const p = (o: Partial<Profile> = {}) => ({ age: 30, weightKg: lbToKg(160), heightCm: 178, gear: ['vest'], injuries: [], ...o }) as Profile
const on = (n: number) => ymd(addDays(parseYmd('2026-01-05'), n)), TODAY = '2026-12-25'

describe('running with a vest', () => {
  it('is never there under 18, and only for people who own one', () => {
    expect(vestShown({ age: 17 })).toBe(false); expect(vestShown({})).toBe(false); expect(vestClosed(p({ age: 17 }), undefined, TODAY)).toMatch(/adults/)
    expect(vestClosed(p({ gear: ['bike'] }), undefined, TODAY)).toMatch(/need a weighted vest/); expect(vestClosed(p({ gear: ['ankle-weights'] }), undefined, TODAY)).toBeTruthy()
    expect(vestClosed(p(), undefined, TODAY)).toBeUndefined()
  })
  it('waits for a doctor, a sore spot and a healthy weight', () => {
    expect(vestClosed(p(), { at: '2026-12-01', see: true }, TODAY)).toMatch(/doctor/); expect(vestClosed(p(), { at: '2026-12-01', see: true, ok: '2026-12-02' }, TODAY)).toBeUndefined()
    expect(vestClosed(p({ injuries: ['knee'] }), undefined, TODAY)).toMatch(/knee/); expect(vestClosed(p({ weightKg: 50 }), undefined, TODAY)).toMatch(/healthy/)
  })
  it('never goes over 10%, 20 lb, or 5% for running from age 51', () => {
    expect(kgToLb(vestMax(p()))).toBeCloseTo(16); expect(kgToLb(vestMax(p({ weightKg: 130 })))).toBeCloseTo(20); expect(kgToLb(vestMax(p({ age: 51 })))).toBeCloseTo(8); expect(kgToLb(vestMax(p({ age: 51 }), 'walk'))).toBeCloseTo(16)
    for (const age of [18, 50, 51, 70]) for (const weightKg of [50, 80, 140]) for (const u of ['imperial', 'metric'] as const) for (let w = 0; w < 90; w++) {
      const q = p({ age, weightKg }), x = vestWeek(q, { since: on(0) }, on(w * 7), u)
      expect(x.kg).toBeLessThanOrEqual(vestMax(q, x.how === 'run' ? 'run' : 'walk') + 1e-9)
    }
  })
  it('walks first, then runs, with every fourth week off', () => {
    const at = (w: number, age = 30) => vestWeek(p({ age }), { since: on(0) }, on((w - 1) * 7), 'imperial')
    expect([1, 2, 3, 4, 5, 8].map((w) => at(w).how)).toEqual(['walk', 'walk', 'run', 'off', 'run', 'off']); expect([1, 6, 7].map((w) => at(w, 55).how)).toEqual(['walk', 'walk', 'run'])
    expect(kgToLb(at(1).kg)).toBeCloseTo(4); expect(kgToLb(at(13).kg)).toBeCloseTo(6)
  })
  it('weight and time never go up in the same week', () => {
    for (const age of [30, 55]) { let was = vestWeek(p({ age }), { since: on(0) }, on(0), 'metric')
      for (let w = 1; w < 60; w++) { const x = vestWeek(p({ age }), { since: on(0) }, on(w * 7), 'metric'); if (x.how === 'off') continue; expect(x.kg > was.kg && x.mins !== was.mins, `${age} week ${w}`).toBe(false); was = x } }
  })
  it('stays off before a race, and on the day of any game', () => {
    const plan = (title: string, date: string): PlannerState => ({ ...EMPTY_PLANNER, starts: [], mine: [{ id: 'a', title, date, start: '09:00', end: '11:00' }] } as unknown as PlannerState)
    expect(vestRace(plan('City 10k', '2026-12-30'), undefined, TODAY)?.title).toBe('City 10k'); expect(vestRace(plan('City 10k', '2027-01-20'), undefined, TODAY)).toBeUndefined()
    expect(vestRace(plan('Soccer game', '2026-12-30'), 'soccer', TODAY)).toBeUndefined(); expect(vestRace(plan('Soccer game', TODAY), 'soccer', TODAY)?.date).toBe(TODAY)
    expect(vestRace(EMPTY_PLANNER, 'xc', TODAY)).toBeUndefined()
  })
  it('picks a day with no legs that day or the next', () => {
    const d = (k: number, focus: string) => ({ date: on(k), name: `d${k}`, day: k, focus, sets: {} }) as unknown as DayPlan
    const week = [d(0, 'Lower'), d(1, 'Upper'), d(2, 'Lower'), d(3, 'Upper'), d(4, 'Rest'), d(5, 'Rest'), d(6, 'Rest')], next = [d(7, 'Lower')]
    expect(vestDay(week, next, on(0))?.date).toBe(on(3)); expect(vestDay(week, next, on(6))).toBeUndefined()
  })
  it('rounds down and reads only a real date', () => {
    expect(kgToLb(roundVest(lbToKg(8.9), 'imperial'))).toBeCloseTo(8); expect(roundVest(3.9, 'metric')).toBe(3.5)
    expect(cleanVest({ since: TODAY })).toEqual({ since: TODAY }); expect(cleanVest({ since: 'x' })).toBeUndefined(); expect(cleanVest(null)).toBeUndefined()
  })
})
