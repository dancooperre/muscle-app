import { describe, expect, it } from 'vitest'
import { READY, levelOffer, levelRows, liftGains, stayUntil, type LevelSource } from './levelup'
import { liftHistory } from './records'
import { startSession, type SessionLog } from './session'
import { cleanTuning } from './tuning'
import type { Profile } from './types'
import { addDays, parseYmd, ymd } from './week'

const START = '2026-01-05', on = (n: number) => ymd(addDays(parseYmd(START), n))
const day = (date: string, sets: [string, number, number][]): SessionLog => {
  const s = startSession(date, 'Full body', sets.map(([exId, kg]) => ({ exId, range: [6, 10] as [number, number], sets: [{ reps: 8, kg, kind: 'work' as const }], target: { kg, reps: 8 }, first: false })), false, 1)
  return { ...s, finishedAt: 2, exercises: s.exercises.map((e, k) => ({ ...e, sets: [{ kg: sets[k][1], reps: sets[k][2], at: 1 }], rating: 'ideal' as const })) }
}
/** 2 workouts a week, and both lifts climb from 100% to `end`. */
const steady = (weeks: number, end: number, o: { kg?: number } = {}): LevelSource => {
  const all = Array.from({ length: weeks * 2 }, (_, k) => {
    const date = on(Math.floor(k / 2) * 7 + (k % 2) * 3), f = 1 + ((end - 1) * k) / (weeks * 2 - 1), kg = o.kg ?? 100
    return kg ? day(date, [['bench-press', 60 * f, 8], ['back-squat', 80 * f, 8]]) : day(date, [['pull-up', 0, Math.round(5 * f)], ['push-up', 0, Math.round(20 * f)]])
  })
  return { sessions: Object.fromEntries(all.map((s) => [s.date, s])), logs: [], programStart: START, tuning: { quiet: {} } }
}
const p = (level: Profile['level'], age = 30) => ({ level, age })

describe('moving up a level', () => {
  it('comes when time, workouts and strength all show it', () => {
    const s = steady(13, 1.3), today = on(13 * 7 - 2), o = levelOffer(p('new'), s, today)!
    expect(o).toMatchObject({ to: 'beginner', why: 'ready' }); expect(o.text).toMatch(/^You did 26 workouts in 12 weeks, and you got stronger: .* is up \d+% and .* is up \d+%\. That is what a Beginner/)
    expect(levelOffer(p('beginner'), steady(27, 1.4), on(27 * 7 - 2))!.text).toContain('what an Intermediate')
    expect(levelOffer(p('intermediate'), steady(106, 1.5), on(106 * 7 - 2))!.text).toContain('over 2 years')
  })
  it('one of the three is not enough', () => {
    expect(levelOffer(p('new'), steady(10, 1.5), on(68))).toBeUndefined() // too soon
    expect(levelOffer(p('new'), steady(13, 1.05), on(89))?.why).not.toBe('ready') // hardly stronger
    const few = steady(13, 1.4); few.sessions = Object.fromEntries(Object.entries(few.sessions).filter((_, k) => k % 2 || k > 22))
    expect(levelOffer(p('new'), few, on(89))).toBeUndefined() // too few workouts
    expect(levelOffer(p('new'), steady(13, 1.4), on(140))).toBeUndefined() // stopped training
  })
  it('the old rule still counts: big lifts level for 3 weeks', () => {
    const s = steady(8, 1); for (let k = 0; k < 8; k++) { const d = on(k * 7 + 5); s.sessions[d] = day(d, [['bench-press', 60, 8]]) }
    expect(levelOffer(p('beginner'), s, on(55))).toMatchObject({ why: 'stuck', to: 'intermediate' })
  })
  it('asks one question, and both answers keep it quiet', () => {
    const s = steady(13, 1.3), today = on(89), o = levelOffer(p('new'), s, today)!, until = stayUntil(o, today)
    expect(until).toBe(on(89 + 42)); expect(stayUntil({ ...o, why: 'stuck' }, today)).toBe(on(89 + 21))
    expect(levelOffer(p('new'), { ...s, tuning: { quiet: { level: until } } }, today)).toBeUndefined()
    // after a move the new level counts from its own first day
    const old = steady(40, 1.8)
    expect(levelOffer(p('beginner'), old, on(278))?.why).toBe('ready')
    expect(levelOffer(p('beginner'), { ...old, tuning: { quiet: {}, levelAt: on(200) } }, on(278))).toBeUndefined()
  })
  it('never Advanced under 18, and nothing above Advanced', () => {
    const s = steady(106, 1.5), today = on(740)
    expect(levelOffer(p('intermediate', 17), s, today)).toBeUndefined(); expect(levelOffer(p('advanced'), s, today)).toBeUndefined()
    expect(levelOffer(p('new', 14), steady(13, 1.3), on(89))?.to).toBe('beginner')
  })
  it('people who train with body weight are judged by their reps', () => {
    const h = steady(13, 1.6, { kg: 0 })
    expect(liftGains(liftHistory(h.sessions, []), START).length).toBeGreaterThan(0)
    expect(liftGains(liftHistory(h.sessions, []), START)[0].pct).toBeGreaterThan(READY.new!.gain)
  })
  it('shows only what really changes', () => {
    const a = { level: 'beginner', age: 30, goal: 'lean' } as Profile, rows = levelRows(a, 'intermediate', 60, 5, { rotate: true, own: false })
    for (const [, now, next] of rows) expect(now).not.toBe(next)
    expect(rows.find((r) => r[0] === 'Most in a day')).toEqual(['Most in a day', '3 workouts', '5 workouts'])
    expect(levelRows(a, 'intermediate', 60, 5, { rotate: true, own: true }).map((r) => r[0])).not.toContain('Split')
    expect(levelRows({ ...a, age: 16 }, 'intermediate', 60, 5, { rotate: true, own: false }).map((r) => r[0]).join()).not.toMatch(/Push set|Most/)
    for (const [f, t] of [['new', 'beginner'], ['beginner', 'intermediate'], ['intermediate', 'advanced']] as const) for (const own of [true, false]) expect(levelRows({ ...a, level: f, age: 15 }, t, 45, 3, { rotate: true, own }).length, `${f} ${own}`).toBeGreaterThan(own && f === 'beginner' ? -1 : 0)
  })
  it('the first day of a level is saved, and a damaged one is dropped', () => {
    expect(cleanTuning({ levelAt: '2026-12-25', quiet: {} }).levelAt).toBe('2026-12-25'); expect(cleanTuning({ levelAt: 'x', quiet: {} }).levelAt).toBeUndefined()
  })
})
