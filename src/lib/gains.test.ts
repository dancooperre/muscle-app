import { existsSync } from 'node:fs'
import { describe, expect, it } from 'vitest'
import { artFor } from '../data/badgeart'
import { gainBadges, nextBests, nextWeeks, steadyWeeks } from './gains'
import { earned, type Source } from './milestones'
import { startSession, type SessionLog } from './session'
import { addDays, parseYmd, ymd } from './week'

const START = '2026-01-05', on = (n: number) => ymd(addDays(parseYmd(START), n)) // a Monday
type Set1 = [exId: string, kg: number, reps: number]
const day = (date: string, sets: Set1[]): SessionLog => {
  const s = startSession(date, 'Upper', sets.map(([exId, kg]) => ({ exId, range: [6, 10] as [number, number], sets: [{ reps: 8, kg, kind: 'work' as const }], target: { kg, reps: 8 }, first: false })), false, 1)
  return { ...s, finishedAt: 2, exercises: s.exercises.map((e, k) => ({ ...e, sets: [{ kg: sets[k][1], reps: sets[k][2], at: 1 }], rating: 'ideal' as const })) }
}
const src = (list: [n: number, ...sets: Set1[]][]): Source => ({ sessions: Object.fromEntries(list.map(([n, ...sets]) => [on(n), day(on(n), sets)])), logs: [], weights: {}, planner: { since: START } })
const got = (s: Source, today = on(900)) => gainBadges(s, today).filter((b) => b.date).map((b) => b.id)
const bench = (n: number, kg: number, reps = 8): [number, Set1] => [n, ['bench-press', kg, reps]]

describe('badges for gains', () => {
  it('counts every new best, and the ladder never runs out', () => {
    expect(got(src(Array.from({ length: 11 }, (_, k) => bench(k * 7, 40 + k * 0.5))))).toContain('bests:10')
    expect(got(src(Array.from({ length: 10 }, (_, k) => bench(k * 7, 40 + k * 0.5))))).not.toContain('bests:10')
    let n = 0; for (let k = 0; k < 12; k++) { expect(nextBests(n)).toBeGreaterThan(n); n = nextBests(n) } expect(n).toBe(6000); expect(nextWeeks(52)).toBe(104)
  })
  it('doubling counts from the best of the first 3 times, and not in the first 4 weeks', () => {
    const ramp = [bench(0, 20), bench(3, 40), bench(7, 40)]
    expect(got(src([...ramp, bench(20, 80)]))).not.toContain('gain:100') // too soon, the first weights were a guess
    expect(got(src([...ramp, bench(60, 60)]))).toContain('gain:50'); expect(got(src([...ramp, bench(60, 78)]))).not.toContain('gain:100')
    const b = gainBadges(src([...ramp, bench(60, 80)]), on(61)).find((x) => x.id === 'gain:100')!
    expect(b).toMatchObject({ date: on(60), size: 'big' }); expect(b.text).toMatch(/Bench press.*double/i)
  })
  it('moves without a weight count reps', () => {
    const s = src([0, 3, 7].map((n): [number, Set1] => [n, ['push-up', 0, 8]]).concat([[40, ['push-up', 0, 16]]]))
    expect(gainBadges(s, on(41)).find((x) => x.id === 'gain:100')!.text).toMatch(/most reps/)
  })
  it('a big day needs 3 bests on exercises they already know', () => {
    const all = (kg: number): Set1[] => [['bench-press', kg, 8], ['back-squat', kg, 8], ['overhead-press', kg, 8]]
    expect(got(src([[0, ...all(20)], [3, ...all(25)]]))).not.toContain('bigday:3')
    expect(got(src([[0, ...all(20)], [3, ...all(20)], [7, ...all(20)], [10, ...all(25)]]))).toContain('bigday:3')
  })
  it('breaking through needs 6 weeks and 4 tries without a best', () => {
    const stuck = [0, 10, 20, 30, 40].map((n) => bench(n, 60))
    expect(got(src([...stuck, bench(50, 62.5)]))).toContain('break')
    expect(got(src([...stuck, bench(41, 62.5)]))).not.toContain('break') // under 6 weeks
    expect(got(src([bench(0, 60), bench(50, 62.5)]))).not.toContain('break') // away is not stuck
  })
  it('steady weeks add up over a break, two workouts each, most one count a week', () => {
    expect(steadyWeeks([on(0), on(2), on(4), on(7), on(70), on(71)])).toEqual([on(2), on(71)])
    expect(got(src([0, 2, 7, 9, 91, 93, 200, 202].map((n) => bench(n, 60))))).toContain('weeks:4')
  })
  it('a max they typed counts, a later day does not, and nothing is ever about body weight', () => {
    const s = { ...src([bench(0, 40), bench(3, 40), bench(7, 40)]), weights: { [on(0)]: 60, [on(300)]: 120 }, typedMax: [{ exId: 'bench-press', date: on(60), kg: 80, reps: 8 }] }
    expect(got(s)).toContain('gain:100'); expect(got(s, on(50))).not.toContain('gain:100')
    for (const b of gainBadges(s, on(300))) expect(`${b.name} ${b.text} ${b.how}`).not.toMatch(/body ?weight|streak|in a row/i)
  })
  it('earned ones join the other badges, one next step of each kind stays ahead', () => {
    const s = src([]); expect(gainBadges(s, START).filter((b) => !b.date).map((b) => b.id)).toEqual(['bests:10', 'gain:50', 'bigday:3', 'break', 'weeks:4'])
    const e = earned(src(Array.from({ length: 11 }, (_, k) => bench(k * 7, 40 + k * 0.5))), on(400)); expect(e.map((b) => b.id)).toContain('bests:10'); expect(e.every((b) => b.date)).toBe(true)
  })
  it('each one has both pictures', () => {
    const ids = ['break', 'gain:50', 'gain:100', 'gain:200', 'bigday:3', 'bigday:5', ...[10, 25, 50, 100, 250, 500, 1000].map((n) => `bests:${n}`), ...[4, 12, 26, 52, 104, 156, 208, 260, 520].map((n) => `weeks:${n}`)]
    for (const id of ids) { const f = artFor(id); expect(f, id).toBeTruthy(); expect(existsSync(`public/badges/${f}.svg`) && existsSync(`public/badges/${f}-locked.svg`), id).toBe(true) }
  })
})
