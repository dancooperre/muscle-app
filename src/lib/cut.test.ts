import { describe, expect, it } from 'vitest'
import { cardioSession, placeCardio, zone2Mins } from './cardio'
import { cutLiftDays, weeklySchedule } from './plan'
import { planWeek } from './week'
import { GENTLE_IDS, generateSession, type GenProfile } from './program'
import { getExercise } from '../data/exercises'
import { steps } from '../data/quiz'

describe('cardio', () => {
  it('zone 2 is 30 to 45 minutes', () => {
    expect(zone2Mins(1)).toBe(30)
    expect(zone2Mins(4)).toBe(35)
    expect(zone2Mins(50)).toBe(45)
  })
  it('gentle cardio is walking, cycling or swimming', () => {
    expect(cardioSession('zone2', { gentle: true, week: 1 }).options).toEqual(['Brisk walk', 'Cycling', 'Swimming'])
    expect(cardioSession('zone2', { gentle: false, week: 1 }).options).toEqual(['Incline walk', 'Bike', 'Rowing machine'])
  })
  it('places 2 zone 2 sessions, or 2 plus 1 interval when there is room', () => {
    expect(placeCardio([1, 3, 5, 6], { intervals: false }).map((c) => c.kind)).toEqual(['zone2', 'zone2'])
    const three = placeCardio([1, 3, 5, 6], { intervals: true })
    expect(three.map((c) => c.kind).sort()).toEqual(['intervals', 'zone2', 'zone2'])
  })
  it('uses only the free days it has', () => {
    expect(placeCardio([4], { intervals: true })).toHaveLength(1)
    expect(placeCardio([], { intervals: true })).toEqual([])
  })
})

describe('fat-loss week', () => {
  it('lifts 3 to 4 days', () => {
    expect([2, 3, 4, 5, 6].map(cutLiftDays)).toEqual([3, 3, 4, 4, 4])
  })
  it('3 days: full body, plus 2 or 3 cardio days on rest days', () => {
    const { split, week } = weeklySchedule('intermediate', 3, { cut: true })
    expect(split.name).toBe('Full body')
    expect(week.filter((d) => d.focus !== 'Rest')).toHaveLength(3)
    const cardio = week.filter((d) => d.cardio)
    expect(cardio.length).toBeGreaterThanOrEqual(2)
    expect(cardio.length).toBeLessThanOrEqual(3)
    for (const d of cardio) expect(d.focus).toBe('Rest')
  })
  it('5 days asked still means 4 lifting days (upper / lower)', () => {
    const { split, week } = weeklySchedule('advanced', 5, { cut: true })
    expect(split.name).toBe('Upper / Lower')
    expect(week.filter((d) => d.focus !== 'Rest')).toHaveLength(4)
    expect(week.filter((d) => d.cardio).length).toBeGreaterThanOrEqual(2)
  })
  it('no interval session for gentle starters or the new level', () => {
    expect(weeklySchedule('new', 3, { cut: true }).week.some((d) => d.cardio === 'intervals')).toBe(false)
    expect(weeklySchedule('beginner', 3, { cut: true, gentle: true }).week.some((d) => d.cardio === 'intervals')).toBe(false)
    expect(weeklySchedule('intermediate', 3, { cut: true }).week.some((d) => d.cardio === 'intervals')).toBe(true)
  })
  it('keeps cardio off sports days', () => {
    const { week } = weeklySchedule('intermediate', 3, { cut: true, busyDays: [1, 3] })
    for (const d of week.filter((x) => x.busy)) expect(d.cardio).toBeUndefined()
  })
  it('other goals have no cardio and no step goal', () => {
    const { week } = weeklySchedule('intermediate', 3, {})
    expect(week.some((d) => d.cardio)).toBe(false)
    const w = planWeek({ profile: { level: 'intermediate', daysPerWeek: 3, goal: 'lean' }, key: '2026-01-05', baseKcal: 2500, baseProtein: 150, logs: [] })
    expect(w.days.some((d) => d.steps)).toBe(false)
  })
  it('planWeek adds the step goal, rising with the program week', () => {
    const prof = { level: 'intermediate' as const, daysPerWeek: 3, goal: 'cut' as const, weightKg: 90, heightCm: 180 }
    const a = planWeek({ profile: prof, key: '2026-01-05', baseKcal: 2200, baseProtein: 198, logs: [], weekNo: 1 })
    const b = planWeek({ profile: prof, key: '2026-01-05', baseKcal: 2200, baseProtein: 198, logs: [], weekNo: 7 })
    expect(a.days[0].steps).toBe(7000)
    expect(b.days[0].steps).toBe(10000)
  })
  it('moving a workout onto a cardio day replaces the cardio', () => {
    const prof = { level: 'intermediate' as const, daysPerWeek: 3, goal: 'cut' as const, weightKg: 90, heightCm: 180 }
    const base = planWeek({ profile: prof, key: '2026-01-05', baseKcal: 2200, baseProtein: 198, logs: [] })
    const from = base.days.find((d) => d.focus !== 'Rest')!.day
    const to = base.days.find((d) => d.cardio)!.day
    const w = planWeek({ profile: prof, key: '2026-01-05', baseKcal: 2200, baseProtein: 198, logs: [], moves: [{ from, to }] })
    expect(w.days[to].focus).not.toBe('Rest')
    expect(w.days[to].cardio).toBeUndefined()
  })
})

describe('joint-friendly start', () => {
  const p: GenProfile = { sex: 'male', weightKg: 110, level: 'new', equipment: ['dumbbells', 'machines', 'barbell', 'cables'], injuries: [], sessionMins: 60, gentle: true }
  const loadout = { units: 'metric' as const, platesKg: [1.25, 2.5, 5, 10, 20], dumbbellsKg: [4, 6, 8, 10, 12, 16, 20, 24], kettlebellsKg: [] }
  it('picks joint-friendly exercises and skips lunges', () => {
    for (const focus of ['Full body', 'Upper', 'Lower'] as const) {
      const ids = generateSession(p, { focus, loadout }).map((x) => x.exId)
      expect(ids.length).toBeGreaterThan(0)
      expect(ids.filter((id) => getExercise(id).pattern === 'lunge')).toEqual([])
      expect(ids.some((id) => GENTLE_IDS.has(id))).toBe(true)
    }
  })
  it('uses squat and push moves that are easy on the joints', () => {
    const ids = generateSession(p, { focus: 'Full body', loadout }).map((x) => x.exId)
    expect(['goblet-squat', 'leg-press']).toContain(ids.find((id) => getExercise(id).pattern === 'squat'))
  })
  it('bodyweight-only gentle plan uses incline push-ups', () => {
    const ids = generateSession({ ...p, equipment: ['bodyweight'] }, { focus: 'Upper', loadout }).map((x) => x.exId)
    expect(ids).toContain('incline-push-up')
  })
  it('without gentle, lunges and barbell lifts are allowed', () => {
    const ids = generateSession({ ...p, gentle: false, level: 'intermediate' }, { focus: 'Lower', loadout }).map((x) => x.exId)
    expect(ids.some((id) => getExercise(id).pattern === 'lunge')).toBe(true)
  })
})

describe('quiz goal question', () => {
  it('offers the three goals in order', () => {
    const goal = steps.find((s) => s.id === 'goal')!
    if (goal.kind !== 'choice') throw new Error('not a choice')
    expect(goal.options.map((o) => [o.value, o.label])).toEqual([
      ['hard', 'Gain weight'], ['lean', 'Build muscle and stay lean'], ['cut', 'Build muscle and lose fat'],
    ])
  })
})
