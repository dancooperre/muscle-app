import { describe, expect, it } from 'vitest'
import { bumpWeight, nextTarget, type NextArgs } from './progress'
import { barbellLoadable, isLoadable } from './loading'

const loadable = barbellLoadable([1.25, 2.5, 5, 10, 20], 20)
const base: NextArgs = { prev: { kg: 60, reps: 6 }, sets: [], rating: 'ideal', range: [6, 10], region: 'upper', loadable }
const sets = (kg: number, ...reps: number[]) => reps.map((r) => ({ kg, reps: r }))

it('a new lifter gets more reps before extra weight on a bodyweight move', () => {
  const a = { prev: { kg: 0, reps: 9 }, rating: 'easy' as const, range: [8, 12] as [number, number], region: 'upper' as const, loadable: [0, 2.5, 5], everySession: true }
  expect(nextTarget({ ...a, sets: [{ kg: 0, reps: 9 }] })).toMatchObject({ change: 'reps', target: { kg: 0, reps: 10 } })
  expect(nextTarget({ ...a, prev: { kg: 0, reps: 12 }, sets: [{ kg: 0, reps: 12 }] }).target.offer).toEqual({ kg: 2.5, reps: 8 })
})

describe('progression', () => {
  it('Easy at the top of the range offers more weight (upper +2.5 kg, reps from the bottom) and keeps the weight until they say yes', () => {
    const r = nextTarget({ ...base, prev: { kg: 60, reps: 9 }, sets: sets(60, 10, 10, 10), rating: 'easy' })
    expect(r.change).toBe('offer')
    expect(r.target).toEqual({ kg: 60, reps: 10, offer: { kg: 62.5, reps: 6 } })
  })
  it('Ideal at the top also offers weight', () => {
    expect(nextTarget({ ...base, sets: sets(60, 10, 10, 10), rating: 'ideal' }).target.offer?.kg).toBe(62.5)
  })
  it('lower body offers 5 kg', () => {
    expect(nextTarget({ ...base, region: 'lower', sets: sets(60, 10, 10, 10), rating: 'easy' }).target.offer?.kg).toBe(65)
  })
  it('Hard never adds weight, even at the top', () => {
    const r = nextTarget({ ...base, sets: sets(60, 10, 10, 10), rating: 'hard' })
    expect(r.change).toBe('same')
    expect(r.target).toEqual({ kg: 60, reps: 6 })
  })
  it('adds one rep when every set hit the target but not the top', () => {
    const r = nextTarget({ ...base, sets: sets(60, 6, 7, 6), rating: 'ideal' })
    expect(r.change).toBe('reps')
    expect(r.target).toEqual({ kg: 60, reps: 7 })
  })
  it('keeps the target when a set fell short', () => {
    const r = nextTarget({ ...base, sets: sets(60, 6, 5, 5), rating: 'ideal' })
    expect(r.change).toBe('same')
    expect(r.target.reps).toBe(6)
  })
  it('one set below the top is not enough to add weight', () => {
    expect(nextTarget({ ...base, prev: { kg: 60, reps: 9 }, sets: sets(60, 10, 10, 9), rating: 'easy' }).change).toBe('reps')
  })
  it('reps never go above the top of the range', () => {
    expect(nextTarget({ ...base, prev: { kg: 60, reps: 10 }, sets: sets(60, 10, 10, 9), rating: 'ideal' }).target.reps).toBeLessThanOrEqual(10)
  })
  it('uses the weight you actually lifted', () => {
    expect(nextTarget({ ...base, sets: sets(55, 10, 10, 10), rating: 'easy' }).target).toMatchObject({ kg: 55, offer: { kg: 57.5 } })
  })
  it('every new target weight can be loaded with the plates you own', () => {
    for (const kg of loadable.filter((w) => w < 150)) {
      for (const region of ['upper', 'lower'] as const) {
        const r = nextTarget({ ...base, region, prev: { kg, reps: 10 }, sets: sets(kg, 10, 10, 10), rating: 'easy' })
        expect(isLoadable(loadable, r.target.offer!.kg), `${kg} -> ${r.target.offer!.kg}`).toBe(true)
        expect(r.target.offer!.kg).toBeGreaterThan(kg)
      }
    }
  })
  it('without a 1.25 plate the jump rounds to what you own but still goes up', () => {
    const l = barbellLoadable([2.5, 5, 10], 20)
    const r = nextTarget({ ...base, loadable: l, prev: { kg: 60, reps: 10 }, sets: sets(60, 10, 10, 10), rating: 'easy' })
    expect(r.target.offer!.kg).toBe(65) // 62.5 is not loadable; nearest tie goes down to 60, so it steps to the next one up
    expect(isLoadable(l, r.target.offer!.kg)).toBe(true)
  })
  it('dumbbell users move to the next dumbbell they own', () => {
    const r = nextTarget({ ...base, loadable: [6, 8, 10, 14, 20], prev: { kg: 10, reps: 12 }, range: [8, 12], sets: sets(10, 12, 12, 12), rating: 'easy' })
    expect(r.target).toEqual({ kg: 10, reps: 12, offer: { kg: 14, reps: 8 } })
  })
  it('at the heaviest weight you own it says so and keeps the weight', () => {
    const r = nextTarget({ ...base, loadable: [20, 22.5], prev: { kg: 22.5, reps: 10 }, sets: sets(22.5, 10, 10, 10), rating: 'easy' })
    expect(r.target.kg).toBe(22.5)
    expect(r.why).toMatch(/no heavier weight/)
  })
  it('new lifters are offered weight every session while it moves well', () => {
    const r = nextTarget({ ...base, everySession: true, sets: sets(60, 6, 6, 6), rating: 'ideal' })
    expect(r.change).toBe('offer')
    expect(r.target.offer).toEqual({ kg: 62.5, reps: 6 })
  })
  it('new lifters who miss a target keep the weight', () => {
    expect(nextTarget({ ...base, everySession: true, sets: sets(60, 6, 5, 6), rating: 'ideal' }).change).toBe('same')
  })
  it('advanced: only the heavy top set decides', () => {
    const mixed = [{ kg: 60, reps: 10 }, { kg: 54, reps: 6 }, { kg: 54, reps: 6 }]
    expect(nextTarget({ ...base, topSetOnly: true, sets: mixed, rating: 'easy' }).change).toBe('offer')
    expect(nextTarget({ ...base, sets: mixed, rating: 'easy' }).change).not.toBe('offer')
  })
  it('no sets logged changes nothing', () => expect(nextTarget(base).change).toBe('same'))
  it('bumpWeight always moves up at least one step', () => {
    expect(bumpWeight(60, 'upper', [20, 60, 70])).toBe(70)
  })
})
