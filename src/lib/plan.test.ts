import { describe, expect, it } from 'vitest'
import { chooseSplit, weeklySchedule } from './plan'
import { cmToIn, inToCm, kgToLb, lbToKg, showWeight } from './units'

describe('chooseSplit', () => {
  it('3 days is full body', () => expect(chooseSplit('new', 3).focuses).toEqual(['Full body', 'Full body', 'Full body']))
  it('4 days is upper/lower, overriding level', () => expect(chooseSplit('new', 4).name).toBe('Upper / Lower'))
  it('advanced 3 days is PPL', () => expect(chooseSplit('advanced', 3).name).toBe('Push / Pull / Legs'))
  it('6 days is PPL x2', () => expect(chooseSplit('intermediate', 6).focuses).toHaveLength(6))
})
describe('weeklySchedule', () => {
  it.each([2, 3, 4, 5, 6])('has %i training days and Sunday rest', (d) => {
    const { week } = weeklySchedule('beginner', d)
    expect(week.filter((x) => x.focus !== 'Rest')).toHaveLength(d)
    expect(week[6].focus).toBe('Rest')
  })
})
describe('units', () => {
  it('round trips', () => {
    expect(lbToKg(kgToLb(80))).toBeCloseTo(80)
    expect(inToCm(cmToIn(180))).toBeCloseTo(180)
  })
  it('shows lb', () => expect(showWeight(100, 'imperial')).toBe(220.5))
})
