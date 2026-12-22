import { describe, expect, it } from 'vitest'
import { defaultLayout, linkWithNext, type LayoutCtx } from './blocks'
import { badReason, cleanChecks, cleanMeasures, isBadDay, streak, streakText, trimDay } from './daycheck'
import { fitSize } from './photos'
import type { SessionLog } from './session'
import { sideText } from '../components/PlateCalc'

const ex = (exId: string, n: number) => ({ exId, range: [6, 10] as [number, number], target: { kg: 60, reps: 8 }, plan: Array.from({ length: n }, () => ({ reps: 8, kg: 60, kind: 'work' as const })), first: false, sets: [] })
const S: SessionLog = { date: '2026-03-02', focus: 'Upper', deload: false, startedAt: 0, started: false, exercises: [ex('bench-press', 3), ex('barbell-row', 4), ex('db-curl', 2)] }
const ctx: LayoutCtx = { gear: [], warmupMins: 10, cooldownMins: 5 }

describe('daily check-in', () => {
  it('counts bad sleep or a very sore body as a bad day, unless they want it all', () => {
    expect(isBadDay({ sleep: 'bad', sore: 'none' })).toBe(true)
    expect(isBadDay({ sleep: 'good', sore: 'very' })).toBe(true)
    expect(isBadDay({ sleep: 'okay', sore: 'some' })).toBe(false)
    expect(isBadDay({ sleep: 'bad', full: true })).toBe(false)
    expect(isBadDay(undefined)).toBe(false)
    expect(badReason({ sleep: 'bad', sore: 'very' })).toBe('you slept badly and you are very sore')
  })
  it('takes one set off each exercise, never below 2, and only once', () => {
    const l = defaultLayout(S, ctx), a = trimDay(S, l)
    expect(a.session.exercises.map((e) => e.plan.length)).toEqual([2, 3, 2])
    expect(trimDay(a.session, a.layout).session.exercises.map((e) => e.plan.length)).toEqual([2, 3, 2])
    expect(S.exercises[0].plan).toHaveLength(3)
  })
  it('takes one round off a circuit', () => {
    const l = defaultLayout(S, ctx), first = l.blocks.find((b) => b.part === 'workout' && b.kind === 'straight')!
    const c = linkWithNext(S, l, first.id), rounds = c.layout.blocks.find((b) => b.kind === 'circuit')!.rounds!
    expect(trimDay(c.session, c.layout).layout.blocks.find((b) => b.kind === 'circuit')!.rounds).toBe(rounds - 1)
  })
})

describe('weeks in a row', () => {
  it('counts weeks, so rest days and a week that just started never break it', () => {
    const s = streak(['2026-03-03', '2026-03-05', '2026-03-10', '2026-03-17'], '2026-03-24')
    expect(s).toEqual({ workouts: 4, weeks: 3, best: 3 })
    expect(streak(['2026-02-03', '2026-02-10', '2026-03-03'], '2026-03-24')).toEqual({ workouts: 3, weeks: 0, best: 2 })
  })
  it('has no guilt in any message', () => {
    for (const s of [{ workouts: 0, weeks: 0, best: 0 }, { workouts: 9, weeks: 0, best: 4 }, { workouts: 9, weeks: 5, best: 5 }]) expect(streakText(s)).not.toMatch(/miss|lost|lose|broke|fail|only/i)
  })
})

describe('extras data', () => {
  it('drops damaged answers and measurements', () => {
    expect(cleanChecks({ '2026-03-02': { sleep: 'bad', sore: 'x' }, y: { sleep: 'bad' } })).toEqual({ '2026-03-02': { sleep: 'bad' } })
    expect(cleanMeasures({ arm: { '2026-03-02': 38, '2026-03-03': -1 }, nose: { '2026-03-02': 3 } })).toEqual({ arm: { '2026-03-02': 38 } })
  })
  it('never makes a photo bigger', () => {
    expect(fitSize(4000, 3000)).toEqual({ w: 1280, h: 960 })
    expect(fitSize(300, 200)).toEqual({ w: 300, h: 200 })
  })
  it('says which plates go on each side', () => {
    expect(sideText(100, [20, 10, 5], 'metric')).toBe('Each side: 20 + 20 kg')
    expect(sideText(20, [20], 'metric')).toBe('Just the bar')
    expect(sideText(101, [20], 'metric')).toBeUndefined()
  })
})
