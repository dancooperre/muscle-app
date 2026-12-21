import { describe, expect, it } from 'vitest'
import { addWeight, parseCustomWeight } from './weights'
import { barbellLoadable, isLoadable, loadableFor } from './loading'
import { generateSession } from './program'
import { getExercise } from '../data/exercises'

describe('custom weights', () => {
  it('reads kg and lb, with comma or dot', () => {
    expect(parseCustomWeight('12.5', 'metric', 'dumbbellsKg')).toEqual({ kg: 12.5 })
    expect(parseCustomWeight('12,5', 'metric', 'dumbbellsKg')).toEqual({ kg: 12.5 })
    expect(parseCustomWeight('30', 'imperial', 'dumbbellsKg')).toEqual({ kg: 13.608 })
    expect(parseCustomWeight(' 0.75 ', 'metric', 'platesKg')).toEqual({ kg: 0.75 })
  })
  it('rejects empty, text, zero, negative and silly values', () => {
    for (const t of ['', 'abc', '0', '-5', '1.2.3', '12kg']) expect('error' in parseCustomWeight(t, 'metric', 'dumbbellsKg'), t).toBe(true)
    expect('error' in parseCustomWeight('80', 'metric', 'platesKg')).toBe(true)
    expect('error' in parseCustomWeight('150', 'metric', 'dumbbellsKg')).toBe(true)
  })
  it('adds a weight once, in order', () => {
    expect(addWeight([5, 10], 7.5)).toEqual([5, 7.5, 10])
    const l = [5, 10]
    expect(addWeight(l, 5.001)).toBe(l)
  })
  it('a custom plate changes what the barbell can load', () => {
    expect(isLoadable(barbellLoadable([5], 20), 31.5)).toBe(false)
    expect(isLoadable(barbellLoadable([5, 0.75], 20), 31.5)).toBe(true)
  })
  it('a custom dumbbell can be a target weight', () => {
    const lo = { units: 'metric' as const, platesKg: [5], dumbbellsKg: [7.5, 11] }
    const s = generateSession({ sex: 'male', weightKg: 70, level: 'beginner', equipment: ['dumbbells'], injuries: [], sessionMins: 60, focus: 'both' }, { focus: 'Full body', loadout: lo })
    for (const x of s) for (const st of x.sets) expect(isLoadable(loadableFor(getExercise(x.exId).equipment, lo), st.kg)).toBe(true)
  })
})
