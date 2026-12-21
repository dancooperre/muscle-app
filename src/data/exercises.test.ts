import { describe, expect, it } from 'vitest'
import { EXERCISES, type Pattern } from './exercises'

describe('exercise library', () => {
  it('has about 60 exercises', () => expect(EXERCISES.length).toBeGreaterThanOrEqual(55))
  it('has unique ids', () => expect(new Set(EXERCISES.map((e) => e.id)).size).toBe(EXERCISES.length))
  it('every exercise has muscles, equipment, how-to steps and form tips', () => {
    for (const e of EXERCISES) {
      expect(e.primary.length, e.id).toBeGreaterThan(0)
      expect(e.steps.length, e.id).toBeGreaterThanOrEqual(3)
      expect(e.tips.length, e.id).toBeGreaterThanOrEqual(2)
      expect(['barbell', 'dumbbells', 'machines', 'bodyweight']).toContain(e.equipment)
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
  it('big lifts are compound lifts', () => { for (const e of EXERCISES.filter((x) => x.big)) expect(['calf', 'biceps', 'triceps', 'core', 'sideDelt']).not.toContain(e.pattern) })
  it('bodyweight exercises start with no extra weight', () => { for (const e of EXERCISES.filter((x) => x.equipment === 'bodyweight')) expect(e.startPct).toBe(0) })
})
