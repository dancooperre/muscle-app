import { describe, expect, it } from 'vitest'
import { cleanPath, firstPath, liftPath, nextMark, paceOf, pathAt, pathPoints, placeOn, sundayPath, type Path } from './path'
import type { Daily } from './trend'
import { addDays, parseYmd, ymd } from './week'

const day = (d: string, n: number) => ymd(addDays(parseYmd(d), n))
const p = { age: 30, goal: 'hard' as const, weightKg: 80, heightCm: 180 }
const T = '2026-03-01'
/** A weigh-in every day for `n` days up to T, moving `rate` percent a week and ending at `end`. */
const log = (end: number, rate: number, n = 28): Daily => Object.fromEntries(Array.from({ length: n }, (_, k) => [day(T, -k), end * (1 + rate / 100) ** (-k / 7)]))
const path: Path = { goal: 'hard', date: day(T, -28), kg: 80 }

describe('the projected path', () => {
  it('climbs at the middle of the target range', () => {
    expect(paceOf(p)).toBe(0.375)
    expect(pathAt(path, p, T)).toBeCloseTo(80 * 1.00375 ** 4, 5)
    expect(paceOf({ ...p, goal: 'cut' })).toBe(-0.75)
  })
  it('there is none for the same weight and none under 18', () => {
    expect(firstPath({ p: { ...p, goal: 'same' }, weights: {}, today: T })).toBeUndefined()
    expect(sundayPath(path, { p: { ...p, age: 17 }, weights: log(85, 0.4), today: T })).toBeUndefined()
  })
  it('starts at the first weigh-in of the plan, or at the weight from the quiz', () => {
    expect(firstPath({ p, weights: { '2026-02-10': 81 }, today: T, since: '2026-02-09' })).toEqual({ goal: 'hard', date: '2026-02-10', kg: 81 })
    expect(firstPath({ p, weights: {}, today: T, since: '2026-02-09' })).toEqual({ goal: 'hard', date: '2026-02-09', kg: 80 })
  })
  it('someone ahead gets a new path from where they are, at the same safe pace', () => {
    const w = log(84, 0.9), next = sundayPath(path, { p, weights: w, today: T })!
    expect(next.date).toBe(T)
    expect(next.kg).toBeGreaterThan(pathAt(path, p, T))
    expect((pathAt(next, p, day(T, 7)) / next.kg - 1) * 100).toBeCloseTo(0.375, 5)
  })
  it('someone behind keeps the path: it never goes down', () => {
    expect(sundayPath(path, { p, weights: log(80.3, 0.05), today: T })).toBe(path)
    // far behind: it waits at the height it had, still not lower
    expect(sundayPath(path, { p, weights: log(78, -0.2), today: T })).toEqual({ ...path, date: T })
  })
  it('losing fat works the other way round', () => {
    const cut = { ...p, goal: 'cut' as const }, old: Path = { goal: 'cut', date: day(T, -28), kg: 100 }
    expect(sundayPath(old, { p: cut, weights: log(95, -1.2), today: T })!.kg).toBeLessThan(pathAt(old, cut, T))
    expect(sundayPath(old, { p: cut, weights: log(97.5, -0.6), today: T })).toBe(old)
    expect(pathAt({ ...old, kg: 62 }, { ...cut }, day(T, 700))).toBeCloseTo(18.5 * 1.8 ** 2, 3)
  })
  it('does nothing on a rough guess, and waits during a planned break', () => {
    expect(sundayPath(path, { p, weights: { [T]: 90 }, today: T })).toBe(path)
    expect(sundayPath(path, { p, weights: log(80, 0), today: T, maintUntil: day(T, 5) })).toEqual({ ...path, date: T })
  })
  it('does not follow a typing mistake', () => {
    expect(sundayPath(path, { p, weights: { ...log(80.5, 0.3), [T]: 120, [day(T, -1)]: 118 }, today: T })).toBe(path)
  })
  it('another goal starts a new path', () => {
    expect(sundayPath({ ...path, goal: 'cut' }, { p, weights: log(80, 0.3), today: T })!.goal).toBe('hard')
  })
  it('says ahead, on or behind', () => {
    const at = pathAt(path, p, T)
    expect(placeOn(path, p, { [T]: at }, T)).toBe('on')
    expect(placeOn(path, p, { [T]: at * 1.01 }, T)).toBe('ahead')
    expect(placeOn(path, p, { [T]: at * 0.99 }, T)).toBe('behind')
    expect(placeOn(path, p, {}, T)).toBeUndefined()
  })
  it('draws weekly points and names the next round number', () => {
    const pts = pathPoints(path, p, day(T, -42), T, 12)
    expect(pts[0].date).toBe(path.date)
    expect(pts).toHaveLength(17)
    expect(nextMark(p, 80.5, T, 2)).toMatchObject({ kg: 82 })
    expect(nextMark(p, 81.9, T, 2)!.kg).toBe(84)
    expect(nextMark({ ...p, goal: 'cut' }, 60, T, 2)).toBeUndefined()
  })
  it('reads a saved path back, and drops nonsense', () => {
    expect(cleanPath(JSON.parse(JSON.stringify(path)))).toEqual(path)
    expect([null, 3, { goal: 'x', date: T, kg: 80 }, { goal: 'hard', date: 'soon', kg: 80 }, { goal: 'hard', date: T, kg: 9000 }].map(cleanPath)).toEqual([undefined, undefined, undefined, undefined, undefined])
  })
})

describe('the path of a lift', () => {
  const a = { target: { kg: 60, reps: 8 }, range: [6, 10] as [number, number], region: 'upper' as const, loadable: [55, 57.5, 60, 62.5, 65, 67.5, 70], perWeek: 2, today: T }
  it('adds reps first, then weight, at most once in 2 weeks, and never goes down', () => {
    const steps = liftPath(a)
    expect(steps[0].kg).toBe(62.5)
    expect(steps.length).toBeGreaterThan(1)
    steps.forEach((s, i) => { if (i) { expect(s.kg).toBeGreaterThan(steps[i - 1].kg); expect(s.date >= day(steps[i - 1].date, 14)).toBe(true) } })
  })
  it('only names weights they can load', () => {
    expect(liftPath({ ...a, loadable: [60] })).toEqual([])
    expect(liftPath({ ...a, loadable: [60, 70] }).map((x) => x.kg)).toEqual([70])
  })
  it('waits after a hard workout and after a step up', () => {
    expect(liftPath({ ...a, rating: 'hard' })[0].date > liftPath(a)[0].date).toBe(true)
    expect(liftPath({ ...a, target: { kg: 60, reps: 10, offer: { kg: 62.5, reps: 6 } }, last: T })[0].date >= day(T, 14)).toBe(true)
  })
})
