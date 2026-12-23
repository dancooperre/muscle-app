import { describe, expect, it } from 'vitest'
import { getExercise } from '../data/exercises'
import { SPORTS } from '../data/sports'
import { visibleScreens } from '../data/quiz'
import { allPlans, bestPlan, healthyRange } from './plans'
import { SLOTS, generateSession, slotsFor, type GenProfile } from './program'
import { sanitizeProfile } from './sanitize'
import { cleanSport, needsFor, sizeUp, sportText, sportWork } from './sportplan'
import type { Focus } from './plan'
import type { Profile } from './types'

const p = { sex: 'male', age: 25, weightKg: 75, heightCm: 180, level: 'intermediate', goal: 'lean' } as Profile
const pick = { id: 'football', pos: 'lb', on: true }
const loadout = { units: 'metric' as const, platesKg: [1.25, 2.5, 5, 10, 20], dumbbellsKg: [5, 10, 15, 20], kettlebellsKg: [] }
const gp: GenProfile = { sex: 'male', weightKg: 75, level: 'intermediate', equipment: ['barbell', 'dumbbells', 'machines', 'cables', 'pullup'], injuries: [], sessionMins: 45 }
const made = (focus: Focus, work?: GenProfile['work'], sessionIndex = 0) => generateSession({ ...gp, work }, { focus, loadout, sessionIndex, count: 6 }).map((x) => getExercise(x.exId))

describe('workouts for a sport', () => {
  it('changes nothing until they say yes', () => {
    expect(sportWork({ ...p, sport: { ...pick, on: false } })).toBeUndefined()
    for (const f of Object.keys(SLOTS) as Focus[]) expect(slotsFor(f, undefined)).toBe(SLOTS[f])
  })
  it('keeps the big lifts in front for every position and every day', () => {
    for (const s of SPORTS) for (const x of s.positions) for (const f of Object.keys(SLOTS) as Focus[]) {
      const lead = f === 'Full body' ? 4 : SLOTS[f].filter((y) => y.big).length
      expect(slotsFor(f, x.work, 1).slice(0, lead)).toEqual(SLOTS[f].slice(0, lead))
      const all = slotsFor(f, x.work, 1).map((y) => y.pattern)
      for (const y of SLOTS[f]) expect(all, `${s.id} ${x.id} ${f}`).toContain(y.pattern)
    }
  })
  it('a pitcher gets the back of the shoulders on an upper day, a sprinter hamstrings on a full body day', () => {
    expect(made('Upper', ['rearDelt', 'lunge', 'core', 'legCurl']).slice(4).map((e) => e.pattern)).toEqual(['rearDelt', 'core'])
    const a = made('Full body', ['legCurl', 'glute', 'calf', 'core']).map((e) => e.pattern), b = made('Full body', ['legCurl', 'glute', 'calf', 'core'], 1).map((e) => e.pattern)
    expect(a.slice(4)).toEqual(['legCurl', 'glute']); expect(b.slice(4)).toEqual(['calf', 'core'])
  })
})

describe('how big players are', () => {
  it('shows a gap and a healthy time to adults', () => {
    const s = sizeUp({ ...p, weightKg: 80, sport: pick })!
    expect(s.common.kg[0]).toBe(95); expect(s.short).toBe(15)
    expect(s.months).toBe(11) // 80 to 95 kg at 0.375% a week is about 46 weeks
    expect(sizeUp({ ...p, weightKg: 100, sport: pick })!.short).toBe(0)
  })
  it('never under 18, for the other sex, in weight classes or without a study', () => {
    expect(sizeUp({ ...p, age: 17, sport: pick })).toBeUndefined()
    expect(sizeUp({ ...p, sex: 'female', sport: pick })).toBeUndefined()
    expect(sizeUp({ ...p, sport: { id: 'combat', pos: 'grapple', on: true } })).toBeUndefined()
    expect(sizeUp({ ...p, sport: { id: 'baseball', pos: 'p', on: true } })).toBeUndefined()
  })
  it('names and needs, most important first', () => {
    expect(sportText(pick)).toBe('Football, linebacker')
    expect(sportText({ id: 'other', pos: 'fast', name: 'Lacrosse', on: false })).toBe('Lacrosse, speed and jumping')
    const n = needsFor(pick).map((x) => x.level); expect(n).toEqual([...n].sort((a, b) => b - a))
  })
  it('cleans what was saved', () => {
    expect(cleanSport({ id: 'football', pos: 'zz', on: true })).toBeUndefined()
    expect(cleanSport({ id: 'x' })).toBeUndefined()
    expect(sanitizeProfile({ sport: null }).sport).toBeNull()
    expect(sanitizeProfile({ sport: { ...pick, extra: 1 } }).sport).toEqual(pick)
    expect('sport' in sanitizeProfile({ sport: 7 })).toBe(false)
  })
})

describe('all plans', () => {
  it('lists every plan for the age, theirs first', () => {
    expect(allPlans(p).map((x) => x.goal)).toEqual(['lean', 'hard', 'max', 'same', 'cut'])
    // no plan ever disappears: one that is not open says why
    for (const age of [13, 16, 30]) for (const weightKg of [50, 80, 130]) expect([...allPlans({ ...p, age, weightKg }).map((x) => x.goal)].sort()).toEqual(['cut', 'hard', 'lean', 'max', 'same'])
    expect(allPlans({ ...p, age: 16 }).filter((x) => x.no).map((x) => x.goal)).toEqual(['same', 'cut'])
    expect(allPlans({ ...p, age: 13 }).filter((x) => !x.no).map((x) => x.goal)).toEqual(['lean'])
  })
  it('recommends from the weight for their height, and never fat loss to a light person', () => {
    expect(bestPlan({ ...p, weightKg: 58 }).goal).toBe('hard')
    expect(bestPlan({ ...p, weightKg: 110, level: 'new' }).goal).toBe('cut')
    expect(bestPlan(p).goal).toBe('lean')
    expect(bestPlan({ ...p, sport: pick }).goal).toBe('hard')
    expect(bestPlan({ ...p, age: 16, weightKg: 50 }).goal).toBe('lean')
    expect(allPlans({ ...p, weightKg: 58 }).find((x) => x.goal === 'cut')!.no).toBeTruthy()
    const goals = (w: number) => visibleScreens({ ...p, weightKg: w }).flatMap((s) => s.members).find((m) => m.id === 'goal')
    const cut = (w: number) => { const g = goals(w); return g?.kind === 'choice' && g.options.some((o) => o.value === 'cut' && (!o.when || o.when({ ...p, weightKg: w }))) }
    expect(cut(58)).toBe(false); expect(cut(80)).toBe(true)
    expect(healthyRange(180).map(Math.round)).toEqual([60, 81])
  })
})
