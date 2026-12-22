import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { INGREDIENTS } from '../data/shakes'
import { useStore } from '../store'
import { EMPTY_FOOD } from './food'
import { barbellLoadable, isLoadable, stillLoads } from './loading'
import { whatChanged } from './ripple'
import { startSession, type SessionLog } from './session'
import type { Profile } from './types'

const P = { sex: 'male', age: 30, heightCm: 180, weightKg: 80, goal: 'lean', level: 'intermediate', daysPerWeek: 4, equipment: ['barbell', 'dumbbells', 'machines'], platesKg: [1.25, 2.5, 5, 10, 20], dumbbellsKg: [10, 20], appetite: 'normal', budget: 'medium', meals: 3 } as Profile
const TODAY = '2026-12-22' // a Tuesday
const s = () => useStore.getState()
const draft = (date: string, x: Partial<SessionLog> = {}): SessionLog => ({ ...startSession(date, 'Upper', [{ exId: 'bench-press', range: [6, 10], sets: [{ reps: 6, kg: 62.5, kind: 'work' }], target: { kg: 62.5, reps: 6 }, first: true }], false, 1), started: false, ...x })

beforeEach(() => {
  vi.useFakeTimers(); vi.setSystemTime(new Date(2026, 11, 22, 9))
  useStore.setState({ profile: { ...P }, done: true, units: 'metric', sessions: {}, moves: {}, weeks: {}, food: EMPTY_FOOD, planner: { times: {}, slots: {}, asked: {} }, tuning: { kcal: 0, steps: 0, cardio: 0, quiet: {}, changes: [] }, programStart: '2026-11-02', progress: {} })
})
afterEach(() => { vi.useRealTimers() })

describe('changing an answer updates what was saved before', () => {
  it('a prepared workout is built again, and one that was started never changes', () => {
    const started = draft('2026-12-21', { started: true })
    useStore.setState({ sessions: { '2026-12-21': started, [TODAY]: draft(TODAY) } })
    s().setAnswer('name', 'Sam'); expect(s().sessions[TODAY]).toBeDefined()
    s().setAnswer('injuries', ['shoulder'])
    expect(s().sessions).toEqual({ '2026-12-21': started })
  })
  it('a list they made themselves stays while they can still do it', () => {
    useStore.setState({ sessions: { [TODAY]: draft(TODAY, { pick: 'own' }) } })
    s().setAnswer('workoutMins', 30); expect(s().sessions[TODAY]).toBeDefined()
    s().setAnswer('platesKg', [20]); expect(s().sessions[TODAY]).toBeUndefined()
  })
  it('new days clear moves and days off for this week and later, not the past', () => {
    const w = { kcalAdjust: 0, acceptedAt: 1, rest: { off: [1] } as never }
    useStore.setState({ moves: { '2026-12-14': '2026-12-15', [TODAY]: '2026-12-23' }, weeks: { '2026-12-14': w, '2026-12-21': w } })
    s().setAnswer('availableDays', [0, 2, 4, 5])
    expect(s().moves).toEqual({ '2026-12-14': '2026-12-15' })
    expect(s().weeks['2026-12-14'].rest).toBeDefined(); expect(s().weeks['2026-12-21']).toMatchObject({ kcalAdjust: 0, rest: undefined })
  })
  it('a new workout length replaces the short version picked for a day, and the time of day stays', () => {
    useStore.setState({ planner: { times: {}, asked: {}, slots: { [TODAY]: { start: '18:00', mins: 30 } } } })
    s().setAnswer('workoutMins', 60)
    expect(s().planner.slots[TODAY]).toEqual({ start: '18:00' })
  })
  it('dairy-free reaches the shake in the builder and the shopping list', () => {
    const milk = INGREDIENTS['whole-milk'], item = { id: 'a', name: milk.name, amount: 2100, unit: 'ml' as const }
    useStore.setState({ food: { ...EMPTY_FOOD, shake: { from: 'mine', amounts: { 'whole-milk': 300, banana: 1 } }, shopping: [item, { ...item, id: 'b', done: true }, { id: 'c', name: 'Napkins' }] } })
    s().setAnswer('dairyFree', true)
    expect(s().food.shake!.amounts).toEqual({ 'soy-milk': 300, banana: 1 })
    expect(s().food.shopping.map((x) => x.name)).toEqual(['Soy milk', milk.name, 'Napkins'])
  })
  it('a new goal brings its own shake, and their version of the old one is kept', () => {
    useStore.setState({ profile: { ...P, goal: 'hard' }, food: { ...EMPTY_FOOD, shake: { from: 'hard', amounts: { 'whole-milk': 500, whey: 2 } } } })
    s().setAnswer('goal', 'cut')
    expect(s().food.shake).toBeUndefined(); expect(s().food.favs).toMatchObject([{ name: 'My Hard gainer', amounts: { 'whole-milk': 500, whey: 2 } }])
  })
  it('a saved weight they can no longer load goes to the next one down', () => {
    const list = barbellLoadable([10, 20], 20), id = 'bench-press'
    expect(isLoadable(list, 62.5)).toBe(false); expect(stillLoads(list, 62.5)).toBe(60); expect(stillLoads(list, 60)).toBe(60)
    useStore.setState({ progress: { [id]: { kg: 62.5, reps: 8, offer: { kg: 65, reps: 6, why: 'x' } as never }, 'push-up': { kg: 0, reps: 9 } } })
    s().setAnswer('platesKg', [10, 20])
    expect(s().progress).toEqual({ [id]: { kg: 60, reps: 8 }, 'push-up': { kg: 0, reps: 9 } })
  })
  it('during the first quiz nothing is rebuilt', () => {
    useStore.setState({ done: false, sessions: { [TODAY]: draft(TODAY) } }); s().setAnswer('daysPerWeek', 3)
    expect(s().sessions[TODAY]).toBeDefined()
  })
})

describe('what changed, in words', () => {
  const news = (change: Partial<Profile>, base: Partial<Profile> = {}) => {
    useStore.setState({ profile: { ...P, ...base } }); const a = s()
    for (const [k, v] of Object.entries(change)) s().setAnswer(k as keyof Profile, v as never)
    return whatChanged({ ...a, profile: a.profile as Profile }, { ...s(), profile: s().profile as Profile }, TODAY).join(' ')
  }
  it('a heavier weight moves calories and protein', () => expect(news({ weightKg: 90 })).toMatch(/Calories: .* to .* a day\. Protein: 144 to 162 g/))
  it('more days show in the week', () => expect(news({ daysPerWeek: 5 })).toContain('Workouts: 4 to 5'))
  it('a new goal names the goal and the shake', () => expect(news({ goal: 'hard' })).toMatch(/Goal: Gain weight.*Your shake: Hard gainer/))
  it('no numbers under 18', () => expect(news({ weightKg: 70 }, { age: 16, weightKg: 60 })).not.toMatch(/\d/))
  it('an answer that changes nothing says nothing', () => expect(news({ name: 'Alex' })).toBe(''))
})
