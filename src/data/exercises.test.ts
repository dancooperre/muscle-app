import { rangeFor } from '../lib/program'
import { describe, expect, it } from 'vitest'
import { EXERCISES, repUnit, type Pattern } from './exercises'

describe('exercise library', () => {
  it('has about 60 exercises', () => expect(EXERCISES.length).toBeGreaterThanOrEqual(55))
  it('has unique ids', () => expect(new Set(EXERCISES.map((e) => e.id)).size).toBe(EXERCISES.length))
  it('every exercise has muscles, equipment, how-to steps and form tips', () => {
    for (const e of EXERCISES) {
      expect(e.primary.length, e.id).toBeGreaterThan(0)
      expect(e.steps.length, e.id).toBeGreaterThanOrEqual(3)
      expect(e.tips.length, e.id).toBeGreaterThanOrEqual(2)
      expect(['barbell', 'dumbbells', 'machines', 'cables', 'bands', 'kettlebells', 'pullup', 'bodyweight']).toContain(e.equipment)
      for (const t of [...e.steps, ...e.tips]) expect(t.length).toBeGreaterThan(10)
    }
  })
  it('has something for every kind of equipment for the main patterns', () => {
    const main: Pattern[] = ['squat', 'hinge', 'hPush', 'vPush', 'hPull', 'vPull']
    for (const eq of ['dumbbells', 'machines', 'bodyweight'] as const) {
      for (const p of ['squat', 'hPush', 'hPull'] as Pattern[]) expect(EXERCISES.some((e) => e.pattern === p && e.equipment === eq), `${eq} ${p}`).toBe(true)
    }
    for (const p of main) expect(EXERCISES.some((e) => e.pattern === p && e.simple), p).toBe(true)
  })
  it('burpees, Nordic curls and Bayesian curls are there to pick, never planned, and Nordic curls ask for few reps', () => {
    for (const id of ['burpee', 'nordic-curl', 'bayesian-cable-curl']) expect(EXERCISES.find((e) => e.id === id)?.extra, id).toBe(true)
    expect(rangeFor(EXERCISES.find((e) => e.id === 'nordic-curl')!)).toEqual([3, 5])
  })
  it('every lift our 3D figure shows is in the library, to pick and never planned by itself', () => {
    const added = ['mountain-climber', 'front-squat', 'sumo-deadlift', 'bulgarian-split-squat', 'rope-pushdown', 'hip-adduction', 'hip-abduction', 'assisted-pull-up', 'preacher-curl', 't-bar-row', 'sled-push', 'crunch']
    for (const id of added) { const e = EXERCISES.find((x) => x.id === id)!; expect(e?.extra, id).toBe(true); expect(e.demo?.type, id).toBe('clip') }
    // on this machine more weight is more help, so no weight is tracked
    expect(EXERCISES.find((e) => e.id === 'assisted-pull-up')!.startPct).toBe(0)
    for (const id of ['mountain-climber', 'farmer-carry', 'sled-push']) expect(repUnit(id), id).toBe('sec')
    for (const id of ['decline-bench-press', 'wide-grip-bench-press', 'close-grip-bench-press', 'decline-db-press']) expect(EXERCISES.find((e) => e.id === id)!.spot, id).toBe('spotter')
    for (const id of ['front-squat', 'low-bar-squat']) expect(EXERCISES.find((e) => e.id === id)!.spot, id).toBe('safety')
  })
  it('big lifts are compound lifts', () => { for (const e of EXERCISES.filter((x) => x.big)) expect(['calf', 'biceps', 'triceps', 'core', 'sideDelt']).not.toContain(e.pattern) })
  it('bodyweight, band and pull-up bar exercises start with no extra weight', () => { for (const e of EXERCISES.filter((x) => ['bodyweight', 'bands', 'pullup'].includes(x.equipment))) expect(e.startPct).toBe(0) })
  it('has exercises for every kind of equipment', () => {
    for (const eq of ['barbell', 'dumbbells', 'machines', 'cables', 'bands', 'kettlebells', 'pullup', 'bodyweight']) expect(EXERCISES.some((e) => e.equipment === eq), eq).toBe(true)
  })
  it('a bodyweight-only plan can cover every muscle group a session asks for', () => {
    for (const p of ['squat', 'hinge', 'lunge', 'glute', 'legCurl', 'calf', 'hPush', 'incPush', 'vPush', 'hPull', 'rearDelt', 'biceps', 'triceps', 'core'] as Pattern[]) {
      expect(EXERCISES.some((e) => e.pattern === p && e.equipment === 'bodyweight'), p).toBe(true)
    }
  })
})
