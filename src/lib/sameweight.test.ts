import { describe, expect, it } from 'vitest'
import { goalsFor, withGoal } from './goals'
import { calorieFloor, bmr, calorieTarget, maintenanceKcal, proteinTarget } from './nutrition'
import { sanitizeProfile } from './sanitize'
import { recommend } from './shakes'
import { NO_TUNING, applyChange, cleanTuning, floorFor, targetsFor, undoChange } from './tuning'
import type { Daily } from './trend'
import type { Profile } from './types'
import { addDays, parseYmd, planWeek, ymd } from './week'
import { sameWeightNews, weeklyCheck, type CheckInput } from './weekcheck'
import { resultLine } from '../components/WeightCheck'

const D = '2026-03-29'
const day = (n: number) => ymd(addDays(parseYmd(D), n))
const P = { name: 'Sam', sex: 'male', age: 30, heightCm: 180, weightKg: 80, goal: 'same', level: 'intermediate', daysPerWeek: 4, workoutMins: 45, equipment: [], injuries: [] } as unknown as Profile
const moving = (pct: number): Daily => Object.fromEntries(Array.from({ length: 21 }, (_, k) => [day(-k), 80 * (1 - (pct / 100) * (k / 7))]))
const input = (o: Partial<CheckInput> = {}): CheckInput => ({ p: P, tuning: NO_TUNING, weights: moving(0), waists: {}, programStart: '2026-01-05', week: 12, date: D, ...o })

describe('Gain muscle, same weight', () => {
  it('is for adults: someone still growing gets "Build muscle and stay lean"', () => {
    expect(goalsFor(30)).toContain('same'); expect(goalsFor(17)).not.toContain('same')
    expect(withGoal({ goal: 'same', age: 17 }).goal).toBe('lean')
    expect(sanitizeProfile({ goal: 'same', age: 30 }).goal).toBe('same')
  })
  it('eats at maintenance with high protein, capped', () => {
    const maint = maintenanceKcal('male', 80, 180, 30, 4)
    expect(Math.abs(calorieTarget({ sex: 'male', kg: 80, cm: 180, age: 30, days: 4, goal: 'same' }) - maint)).toBeLessThanOrEqual(5)
    expect(proteinTarget(80, 'same')).toEqual({ grams: 176, min: 144, max: 192 })
    expect(proteinTarget(150, 'same').grams).toBe(250)
  })
  it('lifts 3 to 4 days, with no cardio or steps added', () => {
    for (const [ask, get] of [[2, 3], [3, 3], [4, 4], [6, 4]]) {
      const w = planWeek({ key: '2026-03-23', profile: { ...P, daysPerWeek: ask }, baseKcal: 2700, baseProtein: 176, logs: [] } as unknown as Parameters<typeof planWeek>[0])
      expect(w.days.filter((d) => d.focus !== 'Rest')).toHaveLength(get)
      expect(w.days.some((d) => d.cardio || d.steps)).toBe(false)
    }
  })
  it('starts on the high-protein shake', () => { expect(recommend(P, 1).id).toBe('lean'); expect(weeklyCheck(input()).stage).toBeUndefined() })
})

describe('the Sunday check at the same weight', () => {
  it('a steady weight is right on plan', () => {
    const c = weeklyCheck(input())
    expect(c.status).toBe('ok')
    expect(resultLine(c, 'metric')).toBe('About the same as last week. Your target is to stay within 0.2 kg a week.')
  })
  it('moves food by 150 kcal when the weight drifts, and can be undone', () => {
    const up = weeklyCheck(input({ weights: moving(0.4) })).offer!, down = weeklyCheck(input({ weights: moving(-0.4) })).offer!
    expect([up.kind, up.choices[0].change.kcal, down.kind, down.choices[0].change.kcal]).toEqual(['fast', -150, 'slow', 150])
    const base = targetsFor(P, NO_TUNING, D).kcal, r = applyChange(P, NO_TUNING, up.choices[0].change, { date: D, kind: 'fast', title: 'Less' })
    expect(targetsFor(P, r.tuning, D).kcal).toBe(base - 150)
    expect(cleanTuning(JSON.parse(JSON.stringify(r.tuning))).changes[0].before.goal).toBe('same')
    expect(undoChange(r.tuning, D)!.tuning.kcal).toBe(0)
  })
  it('never goes below the safe floor', () => {
    expect(floorFor(P)).toBeGreaterThanOrEqual(Math.max(calorieFloor('male'), bmr('male', 80, 180, 30)))
    const tuning = { ...NO_TUNING, kcal: -600 }
    expect(targetsFor(P, tuning, D).kcal).toBeGreaterThanOrEqual(floorFor(P))
  })
  it('a growing waist offers fat loss the second time', () => {
    const tuning = { ...NO_TUNING, kcal: -150, changes: [{ date: day(-15), kind: 'fast', title: 'x', before: { goal: 'same' as const, daysPerWeek: 4, kcal: 0, steps: 0, cardio: 0 } }] }
    const o = weeklyCheck(input({ weights: moving(0.4), tuning, waists: { [day(-30)]: 85, [D]: 88 } })).offer!
    expect(o.choices.map((c) => c.id)).toEqual(['kcal', 'cut'])
  })
  it('falling lifts at a steady weight mean more food', () => {
    expect(weeklyCheck(input({ lifts: 'down' })).offer).toMatchObject({ kind: 'weaker', choices: [{ change: { kcal: 150 } }] })
    expect(weeklyCheck(input({ lifts: 'up' })).status).toBe('ok')
  })
  it('says if it works from the waist and the lifts', () => {
    expect(sameWeightNews({ lifts: 'up', waist: 'down' })).toMatch(/^It is working/)
    expect(sameWeightNews({ lifts: 'same', waist: 'up' })).toContain('Check your portions')
    expect(sameWeightNews({})).toContain('measure your waist')
  })
})
