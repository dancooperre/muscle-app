import { describe, expect, it } from 'vitest'
import { useStore } from '../store'
import { dayPicture, planLifts } from './inplan'
import type { CustomPlan } from './plandraft'
import type { SessionLog } from './session'
import type { Profile } from './types'
import type { DayPlan } from './week'

const p = { name: 'Sam', age: 25, sex: 'male', heightCm: 178, weightKg: 75, goal: 'lean', level: 'beginner', daysPerWeek: 4, sessionMins: 45, equipment: ['barbell', 'dumbbells', 'machines', 'cables'], platesKg: [20, 10, 5, 2.5], dumbbellsKg: [10, 15, 20], injuries: [] } as unknown as Profile
const today = new Date('2026-12-30T12:00:00'), s = { ...useStore.getState(), rotate: true }
const day = { name: 'Wednesday', date: '2026-12-30', focus: 'Upper' } as DayPlan
const own = { v: 1, days: [{ id: 'd1', name: 'Mine', blocks: [
  { id: 'a', part: 'warmup', kind: 'timed', items: [{ id: 'm', name: 'Walk', seconds: 60 }] },
  { id: 'b', part: 'workout', kind: 'straight', items: [{ id: 'x', exId: 'barbell-row' }, { id: 'y', exId: 'barbell-row' }] }] }] } as unknown as CustomPlan

describe('what is in their plan', () => {
  it('lists a usual week, each exercise once', () => {
    const ids = planLifts(p, s, today).map((e) => e.id)
    expect(ids.length).toBeGreaterThan(6)
    expect(new Set(ids).size).toBe(ids.length)
  })
  it('follows their own plan, without the warm-up', () => expect(planLifts(p, { ...s, customPlan: own }, today).map((e) => e.id)).toEqual(['barbell-row']))
  it('names the first exercise only when the list of the day is made', () => {
    expect(dayPicture(p, s, day, today)?.sure ?? false).toBe(false)
    const made = { '2026-12-30': { exercises: [{ exId: 'barbell-row' }] } as unknown as SessionLog }
    expect(dayPicture(p, { ...s, sessions: made }, day, today)).toMatchObject({ sure: true, ex: { id: 'barbell-row' } })
    expect(dayPicture(p, { ...s, customPlan: own }, { ...day, custom: 'd1' } as DayPlan, today)).toMatchObject({ sure: true, ex: { id: 'barbell-row' } })
  })
})
