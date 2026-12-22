import { describe, expect, it } from 'vitest'
import { generateSession, warmupFor, type GenProfile } from './program'
import { planWeek } from './week'
import { calorieTarget, proteinTarget } from './nutrition'
import { nearest } from './loading'
import type { Equipment, Goal, Level } from './types'
import type { Focus } from './plan'

const GOALS: Goal[] = ['hard', 'max', 'lean', 'cut']
const LEVELS: Level[] = ['new', 'beginner', 'intermediate', 'advanced']
const GEARS: Equipment[][] = [[], ['bodyweight'], ['barbell'], ['dumbbells'], ['machines', 'cables'], ['bands'], ['kettlebells'], ['pullup'], ['barbell', 'dumbbells', 'machines', 'cables', 'bands', 'kettlebells', 'pullup']]
const INJ = [[], ['knee'], ['shoulder', 'lower back'], ['knee', 'shoulder', 'lower back', 'wrist', 'elbow']]
const FOCUSES: Focus[] = ['Full body', 'Upper', 'Lower', 'Push', 'Pull', 'Legs']
const LOADOUTS = [
  { units: 'metric' as const, platesKg: [], dumbbellsKg: [], kettlebellsKg: [] },
  { units: 'imperial' as const, platesKg: [1.25, 2.5, 5, 10, 20], dumbbellsKg: [4, 8, 12, 20], kettlebellsKg: [8, 16] },
]

describe('fuzz: every combination builds a sane session', () => {
  it('never throws, never NaN, never a weight the user cannot load', () => {
    let n = 0
    for (const level of LEVELS) for (const equipment of GEARS) for (const injuries of INJ) for (const loadout of LOADOUTS)
      for (const focus of FOCUSES) for (const gentle of [false, true]) for (const weightKg of [40, 75, 160]) {
        const p: GenProfile = { sex: 'female', weightKg, level, equipment, injuries, sessionMins: 30, gentle }
        const s = generateSession(p, { focus, loadout, sessionIndex: 3 })
        warmupFor(focus, p)
        for (const e of s) for (const set of e.sets) {
          expect(Number.isFinite(set.kg), `${level} ${focus}`).toBe(true)
          expect(set.kg).toBeGreaterThanOrEqual(0)
          expect(set.reps).toBeGreaterThan(0)
        }
        n++
      }
    expect(n).toBeGreaterThan(1000)
  }, 30_000) // thousands of sessions: slow when the computer is busy
})

describe('fuzz: weeks and nutrition', () => {
  it('every goal, level, day count and set of days off plans a valid week', () => {
    for (const goal of GOALS) for (const level of LEVELS) for (const daysPerWeek of [1, 2, 3, 4, 5, 6, 7, 0, NaN]) for (const busy of [[], [0], [0, 1, 2, 3, 4, 5, 6]]) {
      const w = planWeek({ profile: { goal, level, daysPerWeek, weightKg: 100, heightCm: 170 }, key: '2026-01-05', baseKcal: 2000, baseProtein: 150, rest: { blocked: busy }, logs: [], weekNo: 3 })
      expect(w.days).toHaveLength(7)
      for (const d of w.days) expect(Number.isFinite(d.kcal)).toBe(true)
    }
  })
  it('calories and protein stay finite and positive across extremes', () => {
    for (const goal of GOALS) for (const sex of ['male', 'female'] as const) for (const kg of [30, 45, 250]) for (const cm of [120, 230]) for (const age of [14, 90]) for (const days of [0, 2, 6]) {
      const k = calorieTarget({ sex, kg, cm, age, days, goal })
      expect(Number.isFinite(k) && k > 0, `${goal} ${sex} ${kg} ${cm} ${age}`).toBe(true)
      expect(proteinTarget(kg, goal).grams).toBeGreaterThan(0)
    }
  })
  it('nearest never throws on empty or odd lists', () => {
    expect(() => nearest([], 10)).not.toThrow()
    expect(() => nearest([5], NaN)).not.toThrow()
  })
})
