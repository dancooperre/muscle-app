import { describe, expect, it } from 'vitest'
import { getExercise } from '../data/exercises'
import { EMPTY_FOOD } from './food'
import { bestReps, boostOn, helpDays, helpFor, helpWorkout, nextOffer, offerFor, paceOf, quietKey, type Help, type HelpSource } from './goalhelp'
import { weekDays } from './daytarget'
import type { MyGoal } from './mygoals'
import { cleanPlanner, EMPTY_PLANNER, type PlannerState } from './planner'
import type { GenProfile } from './program'
import type { SessionLog } from './session'
import type { Loadout } from './loading'
import type { Profile } from './types'
import { addDays, parseYmd, ymd } from './week'

const TODAY = '2027-03-03' // a Wednesday
const p = { name: 'Zed', sex: 'male', age: 30, heightCm: 180, weightKg: 80, goal: 'lean', level: 'intermediate', daysPerWeek: 4, meals: 3, injuries: [], equipment: ['barbell', 'dumbbells', 'cables', 'pullup'], gear: ['barbell', 'dumbbells', 'flat-bench', 'rack', 'cables', 'pullup'] } as unknown as Profile
const gp: GenProfile = { sex: 'male', weightKg: 80, level: 'intermediate', equipment: p.equipment, gear: p.gear, injuries: [], sessionMins: 45 }
const loadout: Loadout = { units: 'metric', platesKg: [1.25, 2.5, 5, 10, 20], dumbbellsKg: [5, 7.5, 10, 12.5, 15, 20], kettlebellsKg: [] }
const goal = (g: Partial<MyGoal>): MyGoal => ({ id: 'a', kind: 'reps', n: 30, exId: 'push-up', from: 10, made: '2027-01-04', due: '2027-12-31', ...g })
const lift = (date: string, exId: string, reps: number, kg: number) => ({ date, startedAt: 1, finishedAt: 2, exercises: [{ exId, sets: [{ reps, kg, at: 1 }], plan: [{ kind: 'work' }], range: [6, 10], target: { kg, reps } }] }) as unknown as SessionLog
/** Two workouts a week for 8 weeks with one exercise. The program starts so that no week ahead is a deload. */
const src = (exId = 'push-up', reps = 10, kg = 0, planner: Partial<PlannerState> = {}): HelpSource => ({
  sessions: Object.fromEntries(Array.from({ length: 16 }, (_, k) => ymd(addDays(parseYmd('2027-01-04'), Math.floor(k / 2) * 7 + (k % 2) * 3))).map((d) => [d, lift(d, exId, reps, kg)])),
  logs: [], weeks: {}, moves: {}, programStart: '2027-01-11', weights: {}, checks: {}, food: EMPTY_FOOD, planner: { ...EMPTY_PLANNER, since: '2027-01-04', holidays: { off: [] }, ...planner } })
const offer = (g: MyGoal, s = src(), who = p) => offerFor(g, s, who, { ...gp, injuries: who.injuries }, loadout, TODAY)

describe('is a goal on track', () => {
  it('says nothing in the first 2 weeks', () => { expect(paceOf(goal({ made: '2027-02-20' }), src('bench-press'), TODAY).state).toBe('new') })
  it('sees an exercise their workouts do not have', () => { expect(paceOf(goal({}), src('bench-press', 5, 60), TODAY)).toMatchObject({ state: 'behind', why: expect.stringContaining('push-up') }) })
  it('is fine when it moves, and behind when it stands still', () => {
    expect(paceOf(goal({}), src('push-up', 14), TODAY).state).toBe('good')
    expect(paceOf(goal({}), src('push-up', 10), TODAY).state).toBe('behind')
    expect(paceOf(goal({ kind: 'workouts', exId: undefined, n: 90 }), src(), TODAY).state).toBe('good')
    expect(paceOf(goal({ kind: 'workouts', exId: undefined, n: 200 }), src(), TODAY).state).toBe('behind')
    expect(paceOf(goal({ gone: '2027-02-01' }), src(), TODAY).state).toBe('good')
  })
})

describe('what helps', () => {
  const own = (text: string, inj: string[] = []) => helpFor(goal({ kind: 'own', exId: undefined, text }), inj)
  it('reads their own words', () => {
    expect(own('Run a mile without stopping')).toEqual({ kind: 'out', act: 'run' })
    expect(own('Run a mile without stopping', ['knee'])).toEqual({ kind: 'out', act: 'walk' })
    expect(own('Bike 20 miles')).toEqual({ kind: 'out', act: 'bike' })
    expect(own('My first pull up')).toEqual({ kind: 'lift', exId: 'pull-up' })
    for (const t of ['Eat breakfast every day', 'Lose 20 pounds by running', 'Sleep enough on school or work nights']) expect(own(t), t).toBeUndefined()
  })
  it('never offers a workout for body weight', () => { expect(helpFor(goal({ kind: 'weight', exId: undefined, kg: 85 }))).toBeUndefined() })
  it('practises with fewer reps or less weight, and never changes the normal weight', () => {
    const reps = helpWorkout('push-up', { gp, loadout, progress: {}, light: false, best: 20 })!
    expect(reps.planned[0]).toMatchObject({ exId: 'push-up', lighter: true }); expect(reps.planned[0].sets.map((x) => x.reps)).toEqual([12, 12, 12])
    const bench = (light: boolean) => helpWorkout('bench-press', { gp, loadout, progress: { 'bench-press': { kg: 60, reps: 8 } }, light })!
    expect(bench(false).planned[0]).toMatchObject({ lighter: true, target: { kg: 52.5, reps: 8 } })
    expect(bench(true).planned[0].target.kg).toBe(47.5); expect(bench(true).planned[0].sets).toHaveLength(2)
    for (const w of [reps, bench(false), bench(true)]) {
      expect(w.planned).toHaveLength(3); expect(new Set(w.planned.map((x) => x.exId)).size).toBe(3)
      expect(w.planned.slice(1).every((x) => !getExercise(x.exId).big && x.sets.length === 2)).toBe(true)
    }
  })
  it('starts with an easier move when they can not do it yet, and never on a sore spot', () => {
    expect(helpWorkout('pull-up', { gp, loadout, progress: {}, light: false, best: 0 })!.planned[0].exId).not.toBe('pull-up')
    expect(helpWorkout('bench-press', { gp: { ...gp, injuries: ['shoulder'] }, loadout, progress: {}, light: false })).toBeUndefined()
    expect(bestReps(goal({}), src('push-up', 14), TODAY)).toBe(14)
  })
})

describe('which day', () => {
  const push: Help = { kind: 'lift', exId: 'bench-press' }
  it('keeps real rest days, once a week, and stays off workouts for the same muscles', () => {
    for (const age of [15, 30]) for (const daysPerWeek of [2, 3, 4, 5, 6]) {
      const who = { ...p, age, daysPerWeek } as Profile, s = src()
      for (const d of helpDays(s, who, push, TODAY)) {
        const week = weekDays(s, who, ymd(addDays(parseYmd(d.date), -((parseYmd(d.date).getDay() + 6) % 7))), TODAY).days, day = week.find((x) => x.date === d.date)!
        if (day.focus === 'Rest') expect(week.filter((x) => x.focus === 'Rest').length - 1).toBeGreaterThanOrEqual(age < 18 ? 2 : 1)
        else expect(['Legs', 'Lower', 'Pull']).toContain(day.focus)
      }
      const first = helpDays(s, who, push, TODAY)[0]
      if (first) { const next = helpDays({ ...s, planner: { ...s.planner, boosts: { [first.date]: 'a' } } }, who, push, TODAY); expect(next.map((d) => weekOf(d.date))).not.toContain(weekOf(first.date)) }
    }
  })
  const weekOf = (d: string) => ymd(addDays(parseYmd(d), -((parseYmd(d).getDay() + 6) % 7)))
  it('never adds lifting under 14, and an easy run only on a rest day', () => {
    const kid = { ...p, age: 12, daysPerWeek: 3 } as Profile
    expect(helpDays(src(), kid, push, TODAY)).toEqual([]); expect(helpDays(src(), kid, { kind: 'extra' }, TODAY)).toEqual([])
    const run = helpDays(src(), kid, { kind: 'out', act: 'run' }, TODAY)
    expect(run.length).toBeGreaterThan(0); expect(run.every((d) => d.rest)).toBe(true)
  })
  it('skips deload weeks, holidays and a day they chose to rest', () => {
    const s = src(), days = helpDays(s, p, push, TODAY)
    expect(days.length).toBeGreaterThan(0)
    expect(helpDays({ ...s, programStart: '2027-02-01' }, p, push, '2027-03-01').every((d) => d.date > '2027-03-07')).toBe(true)
    expect(helpDays({ ...s, planner: { ...s.planner, asked: { [`rest:${TODAY}`]: TODAY } } }, p, push, TODAY).map((d) => d.date)).not.toContain(TODAY)
  })
})

describe('the offer', () => {
  it('is only there for a goal that is behind, with a day and a reason', () => {
    expect(offer(goal({}))).toMatchObject({ help: { exId: 'push-up' }, why: expect.any(String) })
    expect(offer(goal({}), src('push-up', 14))).toBeUndefined()
  })
  it('stays away in season, from a sore spot, before the doctor said yes, and when they stopped training', () => {
    expect(offerFor(goal({}), src(), p, { ...gp, volume: 'less' }, loadout, TODAY)).toBeUndefined()
    expect(offer(goal({}), src(), { ...p, injuries: ['wrist'] } as Profile)).toBeUndefined()
    expect(offer(goal({}), { ...src(), health: { at: '2027-01-04', see: true } })).toBeUndefined()
    expect(offer(goal({}), { ...src(), sessions: {} })).toBeUndefined()
  })
  it('is quiet for 2 weeks after a no and after an extra', () => {
    const on = (pl: Partial<PlannerState>) => nextOffer([goal({})], src('push-up', 10, 0, pl), p, gp, loadout, TODAY)
    expect(on({})?.goal.id).toBe('a')
    expect(on({ asked: { [quietKey('a')]: '2027-02-20' } })).toBeUndefined()
    expect(on({ boosts: { '2027-02-24': 'a' } })).toBeUndefined()
    expect(on({ asked: { [quietKey('a')]: '2027-02-01' }, boosts: { '2027-02-10': 'a' } })?.goal.id).toBe('a')
    // the other goal gets its turn
    expect(nextOffer([goal({}), goal({ id: 'b' })], src('push-up', 10, 0, { boosts: { '2027-02-10': 'a' } }), p, gp, loadout, TODAY)?.goal.id).toBe('b')
  })
  it('is saved, cleaned, and gone when the goal is let go', () => {
    expect(cleanPlanner({ boosts: { '2027-03-05': 'a', bad: 'b', '2027-03-06': 3 } }).boosts).toEqual({ '2027-03-05': 'a' })
    expect(boostOn({ boosts: { '2027-03-05': 'a' } }, [goal({})], '2027-03-05')?.id).toBe('a')
    expect(boostOn({ boosts: { '2027-03-05': 'a' } }, [goal({ gone: '2027-03-04' })], '2027-03-05')).toBeUndefined()
  })
})
