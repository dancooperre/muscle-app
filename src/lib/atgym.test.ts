import { describe, expect, it } from 'vitest'
import { atGym, gymLabel } from './atgym'
import { weekDays } from './daytarget'
import { sessionKey } from './another'
import { startSession, type SessionLog } from './session'
import type { Profile } from './types'

const person = { sex: 'male', age: 30, heightCm: 180, weightKg: 80, goal: 'lean', level: 'intermediate', focus: 'both', daysPerWeek: 4, activeNow: false, activities: [], equipment: ['barbell', 'dumbbells'] } as unknown as Profile
type S = Parameters<typeof atGym>[0]
const store = (o: Partial<S> = {}): S => ({ logs: [], weeks: {}, moves: {}, sessions: {}, tuning: {}, programStart: '2026-12-07', ...o }) as S
const days = weekDays(store(), person, '2026-12-07').days
const TRAIN = days.find((d) => d.focus !== 'Rest')!.date, REST = days.find((d) => d.focus === 'Rest')!.date
const ses = (date: string, o: Partial<SessionLog> = {}): Record<string, SessionLog> => {
  const s = { ...startSession(date, 'x', [{ exId: 'db-curl', range: [8, 12], sets: [{ reps: 8, kg: 10, kind: 'work' }], target: { kg: 10, reps: 8 }, first: true }], false, 1), ...o }
  return { [sessionKey(date, s.no)]: s }
}

describe("I'm at the gym", () => {
  it("opens the start screen of today's workout, at every age", () => {
    for (const age of [13, 16, 30, 70]) expect(atGym(store(), { ...person, age }, TRAIN)).toEqual({ do: 'start', no: 1 })
  })
  it('keeps what they changed before, but never starts an empty list', () => {
    expect(atGym(store({ sessions: ses(TRAIN, { started: false }) }), person, TRAIN)).toEqual({ do: 'start', no: 1 })
    expect(atGym(store({ sessions: ses(TRAIN, { started: false, exercises: [] }) }), person, TRAIN)).toEqual({ do: 'look', done: false })
  })
  it('goes back into a workout that is going, also an extra one', () => {
    expect(atGym(store({ sessions: ses(TRAIN) }), person, TRAIN)).toEqual({ do: 'resume', no: 1 })
    expect(atGym(store({ sessions: { ...ses(TRAIN, { finishedAt: 2 }), ...ses(TRAIN, { no: 2 }) } }), person, TRAIN)).toEqual({ do: 'resume', no: 2 })
  })
  it('never starts a second workout by itself', () => {
    expect(atGym(store({ sessions: ses(TRAIN, { finishedAt: 2 }) }), person, TRAIN)).toEqual({ do: 'look', done: true })
  })
  it('is an extra workout on a rest day, and asks under 14 because their next one would move', () => {
    expect(atGym(store(), person, REST)).toEqual({ do: 'start', no: 2 })
    expect(atGym(store(), { ...person, age: 13 }, REST)).toEqual({ do: 'look', done: false })
  })
  it('asks first on a holiday', () => {
    expect(atGym(store({ programStart: '2026-12-21' }), person, '2026-12-25')).toEqual({ do: 'look', done: false })
  })
  it('does not say gym to someone who trains at home', () => {
    expect([gymLabel({ trainAt: 'home' }), gymLabel({ trainAt: 'both' }), gymLabel({} as Profile)]).toEqual(['Start workout', "I'm at the gym", "I'm at the gym"])
  })
})
