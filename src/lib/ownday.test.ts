import { describe, expect, it } from 'vitest'
import { getExercise } from '../data/exercises'
import { readyOnes, type SavedWorkout } from './myworkouts'
import { addItems, autoName, cleanOwnDays, daysToFill, meant, ownOn, ownWeek, putOnDay, readMove, readMoves, splitMoves, takeOff, type OwnDays } from './ownday'
import { emptyDay, lifts, type DDay } from './plandraft'
import { cleanPlanner } from './planner'
import { planWeek, previewRest, type WeekInput } from './week'
import { weekArgs, type WeekSource } from './weekargs'

const GYM = ['barbell', 'dumbbells', 'cables', 'machines', 'pullup'] as const
const read = (t: string) => readMoves(t, 'imperial', [...GYM])
const names = (t: string) => read(t).map((x) => (x.item.type === 'lift' ? x.own?.name ?? getExercise(x.item.exId).name : `${x.item.name} ${x.item.seconds / 60} min`))
const lift = (t: string) => { const x = readMove(t, 'imperial', [...GYM])!.item; if (x.type !== 'lift') throw new Error('not a lift'); return x }
const TODAY = '2027-01-04' // a Monday
const typed = (t: string): DDay => addItems(emptyDay(''), read(t).map((x) => x.item)).day
const put = (o: OwnDays | undefined, l: SavedWorkout[], date: string, t: string, every = false, was?: string) => putOnDay(o, l, { date, day: typed(t), every, was, now: 1_798_000_000_000, today: TODAY })

describe('reading what they type', () => {
  it('this, this and this', () => {
    expect(names('bench, squats and curls')).toEqual(['Barbell bench press', 'Barbell back squat', 'Dumbbell curl'])
    expect(names("I'm going to do push-ups, then pull ups, and dips")).toEqual(['Push-up', 'Pull-up', 'Chest dip'])
    expect(names('1. Bench press 3x10\n2. Lat pulldown 3x12\n- lunges')).toEqual(['Barbell bench press', 'Lat pulldown', 'Dumbbell walking lunge'])
    expect(names('bench 3x10 and curls 3x12')).toEqual(['Barbell bench press', 'Dumbbell curl'])
    expect(splitMoves('clean and jerk, rows')).toEqual(['clean and jerk', 'rows'])
  })
  it('sets, reps and weight, in the ways people say them', () => {
    expect(lift('bench press 3x10')).toMatchObject({ exId: 'bench-press', sets: 3, repsMin: 10, repsMax: 10 })
    expect(lift('3 sets of 10 reps curls')).toMatchObject({ exId: 'db-curl', sets: 3, repsMin: 10 })
    expect(lift('3 sets of bench press')).toMatchObject({ exId: 'bench-press', sets: 3 })
    expect(lift('5 by 5 squats')).toMatchObject({ exId: 'back-squat', sets: 5, repsMin: 5 })
    expect(lift('bench 225').weight).toMatchObject({ kind: 'fixed', kg: 102.06 })
    expect(lift('push-ups 20')).toMatchObject({ exId: 'push-up', repsMin: 20, weight: { kind: 'none' } })
    expect(lift('plank 60 seconds')).toMatchObject({ exId: 'plank', repsMin: 60, workSec: 60 })
    expect(lift('squats')).toMatchObject({ sets: 3, weight: { kind: 'none' } })
  })
  it('cardio is timed, and a move we do not know is kept', () => {
    expect(names('20 min treadmill, running')).toEqual(['Treadmill 20 min', 'Running 10 min'])
    const [x] = read('tire flips 3x10 200 lb')
    expect(x).toMatchObject({ own: { name: 'Tire flips' }, item: { sets: 3, repsMin: 10, note: '200 lb' } })
    expect(read('!!!, 12')).toEqual([])
  })
  it('asks when it is only close, and never swaps by itself', () => {
    const [x] = read('tricep extensions 3x12')
    expect(x.own?.name).toBe('Tricep extensions')
    expect(x.close).toContain('overhead-triceps-extension')
    const d = meant(addItems(emptyDay(''), [x.item]).day, x.item.id, 'overhead-triceps-extension')
    expect(lifts(d)[0]).toMatchObject({ exId: 'overhead-triceps-extension', sets: 3, repsMin: 12 })
  })
  it('adds a move once', () => {
    const d = typed('bench, squats'), r = addItems(d, read('bench, rows').map((x) => x.item))
    expect(lifts(r.day).map((l) => l.exId)).toEqual(['bench-press', 'back-squat', 'barbell-row'])
    expect(r.twice).toEqual(['bench-press'])
  })
})

describe('a workout on a day', () => {
  it('only that date, or every week from then on', () => {
    const a = put(undefined, [], '2027-01-06', 'bench, rows')
    expect(a.w.name).toBe('Wednesday workout')
    expect(ownOn(a.own, a.list, '2027-01-06')?.once).toBe(true)
    expect(ownOn(a.own, a.list, '2027-01-13')).toBeUndefined()
    const b = put(a.own, a.list, '2027-01-07', 'squats', true)
    expect(ownOn(b.own, b.list, '2027-01-14')?.w.id).toBe(b.w.id)
    expect(ownOn(b.own, b.list, '2026-12-31')).toBeUndefined() // never in the past, so nothing counts as missed
  })
  it('the same list is not saved twice, and a change does not touch one they named', () => {
    const a = put(undefined, [], '2027-01-06', 'bench, rows')
    const same = put(a.own, a.list, '2027-01-08', 'bench, rows', false, a.w.id)
    expect(same.list).toHaveLength(1)
    const other = put(same.own, same.list, '2027-01-08', 'bench, curls', false, a.w.id) // Wednesday still uses the old one
    expect(other.list).toHaveLength(2)
    expect(lifts(ownOn(other.own, other.list, '2027-01-06')!.w).map((l) => l.exId)).toEqual(['bench-press', 'barbell-row'])
    const again = put(other.own, other.list, '2027-01-08', 'bench, dips', false, other.w.id)
    expect(again.list).toHaveLength(2) // its own one changes in place
    const named = [{ ...a.w, auto: undefined, name: 'Push day' }], n = put(a.own, named, '2027-01-06', 'bench', false, a.w.id)
    expect(n.list.map((w) => w.name)).toEqual(['Push day', 'Wednesday workout'])
    expect(autoName('2027-01-06', n.list)).toBe('Wednesday workout 2')
  })
  it('skips one date of a weekly one, or takes it off for good', () => {
    const a = put(undefined, [], '2027-01-05', 'bench', true), skip = takeOff(a.own, '2027-01-12', false)
    expect(ownOn(skip, a.list, '2027-01-12')).toBeUndefined()
    expect(ownOn(skip, a.list, '2027-01-19')).toBeDefined()
    expect(takeOff({ ...a.own, only: '2027-01-05' }, '2027-01-05', true)).toEqual({})
  })
  it('old lists we named leave My workouts after a month, theirs stay', () => {
    const a = put(undefined, [], '2027-01-06', 'bench'), mine = { ...a.w, id: 'w-mine', name: 'Push day', auto: undefined, at: 5 }
    const later = putOnDay(a.own, [{ ...a.w, at: 5 }, mine], { date: '2027-03-01', day: typed('squats'), every: false, now: new Date(2027, 2, 1).getTime(), today: '2027-03-01' })
    expect(later.list.map((w) => w.name)).toEqual(['Push day', 'Monday workout'])
  })
  it('a workout of today that is going is left alone', () => {
    expect(daysToFill(TODAY, false)[0]).toBe(TODAY)
    expect(daysToFill(TODAY, true)).toEqual(['2027-01-05', '2027-01-06', '2027-01-07', '2027-01-08', '2027-01-09', '2027-01-10', '2027-01-11'])
  })
  it('is saved and read back', () => {
    const a = put({ typing: { '2027-01-09': typed('rows') }, only: TODAY }, [], '2027-01-05', 'bench', true), own = { ...a.own, only: TODAY }
    expect(cleanPlanner(JSON.parse(JSON.stringify({ own }))).own).toEqual(JSON.parse(JSON.stringify({ ...own, typing: { '2027-01-09': { ...own.typing!['2027-01-09'], name: 'Day 1' } } })))
    expect(cleanOwnDays({ once: { nope: 'x' }, weekly: { 9: { id: 'a', from: TODAY } }, only: 3 })).toBeUndefined()
    expect(readyOnes(a.list)).toHaveLength(1)
  })
})

describe('the week follows it', () => {
  const src = (own: OwnDays | undefined, myWorkouts: SavedWorkout[], more: Partial<WeekSource> = {}): WeekSource => ({ logs: [], weeks: {}, moves: {}, sessions: {}, planner: { own, holidays: { off: [] } }, myWorkouts, ...more })
  const base = { profile: { goal: 'lean' as const, level: 'intermediate' as const, daysPerWeek: 4 }, baseKcal: 0, baseProtein: 0 }
  const week = (s: WeekSource) => planWeek({ ...base, ...weekArgs(s, TODAY) }).days
  const plain = week(src(undefined, []))
  it('takes the place of the plan on that day, and leaves the others', () => {
    const a = put(undefined, [], '2027-01-06', 'bench, rows'), b = put(a.own, a.list, '2027-01-05', 'squats'), days = week(src(b.own, b.list))
    expect(plain[2].focus).toBe('Rest')
    expect(days[2]).toMatchObject({ label: 'Wednesday workout', custom: a.w.id })
    expect(days[1].label).toBe('Tuesday workout')
    for (const d of [0, 3, 4, 5, 6]) expect(days[d]).toEqual(plain[d])
  })
  it('rest on the days they leave empty, only when they said so', () => {
    const a = put(undefined, [], '2027-01-06', 'bench', true), days = week(src({ ...a.own, only: '2027-01-05' }, a.list))
    expect(days.map((d) => d.focus !== 'Rest')).toEqual([true, false, true, false, false, false, false]) // Monday was before they said it
  })
  it('stays on a holiday they picked by hand, while a weekly one moves', () => {
    const holidays = { holidays: [2] }, once = put(undefined, [], '2027-01-06', 'bench'), weekly = put(undefined, [], '2027-01-06', 'bench', true)
    const at = (x: typeof once) => planWeek({ ...base, ...weekArgs(src(x.own, x.list), TODAY), ...holidays }).days
    expect(at(once)[2].custom).toBe(once.w.id)
    expect(at(weekly)[2]).toMatchObject({ focus: 'Rest', holiday: true })
    expect(at(weekly).some((d) => d.custom === weekly.w.id)).toBe(true)
  })
  it('a weekly one stays off a day they can not train this week, and the Sunday picker still counts the plan', () => {
    const a = put(undefined, [], '2027-01-06', 'bench', true), rest = { blocked: [2] }
    const input: WeekInput = { ...base, ...weekArgs(src(a.own, a.list), TODAY) }
    expect(planWeek({ ...input, rest }).days[2].focus).toBe('Rest')
    expect(previewRest(input, [2], undefined).n).toBe(4)
    expect(ownWeek(a.own, a.list, TODAY).own).toHaveLength(1)
  })
})
