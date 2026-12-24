import { describe, expect, it } from 'vitest'
import { askDefault, notDefault, pickToday, setMain, shakeOf } from './defaultshake'
import { EMPTY_FOOD, addEntry, cleanFood, shakeEntry, type FoodState } from './food'
import type { Profile } from './types'

const p = { age: 30, sex: 'male', heightCm: 180, weightKg: 75, goal: 'hard', diet: 'all' } as unknown as Profile
const drank = (f: FoodState, name: string, ...days: string[]) => days.reduce((g, d) => addEntry(g, d, shakeEntry(name, { 'whole-milk': 300, whey: 1 })), f)

describe('a default shake', () => {
  it('asks after the same shake on 3 days of the last week', () => {
    const two = drank(EMPTY_FOOD, 'Lean bulk', '2026-12-22', '2026-12-23')
    expect(askDefault(two, '2026-12-23')).toBeUndefined()
    expect(askDefault(drank(two, 'Lean bulk', '2026-12-23'), '2026-12-23')).toBeUndefined() // two on one day is one day
    const three = drank(two, 'Lean bulk', '2026-12-24')
    expect(askDefault(three, '2026-12-24')).toEqual({ id: 'lean', name: 'Lean bulk', days: 3 })
    expect(askDefault(three, '2026-12-31')).toBeUndefined()
  })
  it('a no is kept for 60 days, and a yes is never asked again', () => {
    const f = drank(EMPTY_FOOD, 'Lean bulk', '2026-12-22', '2026-12-23', '2026-12-24')
    expect(askDefault(notDefault(f, 'lean', '2026-12-24'), '2026-12-24')).toBeUndefined()
    expect(askDefault(setMain(f, 'lean'), '2026-12-24')).toBeUndefined()
    expect(askDefault(drank(notDefault(f, 'lean', '2026-12-24'), 'Lean bulk', '2027-03-01', '2027-03-02', '2027-03-03'), '2027-03-03')?.id).toBe('lean')
  })
  it('works for a shake they named, and a deleted one is not asked about', () => {
    const f = drank({ ...EMPTY_FOOD, favs: [{ id: 'fav-1', name: 'Morning', amounts: { 'whole-milk': 300 } }] }, 'Morning', '2026-12-22', '2026-12-23', '2026-12-24')
    expect(askDefault(f, '2026-12-24')?.id).toBe('fav-1')
    expect(askDefault({ ...f, favs: [] }, '2026-12-24')).toBeUndefined()
    expect(shakeOf({ ...f, favs: [] }, 'fav-1', p)).toBeUndefined()
  })
  it('another shake for today does not change the default, and both are saved', () => {
    const f = pickToday(setMain(EMPTY_FOOD, 'lean'), 'bed', p, '2026-12-24')
    expect(f.main).toBe('lean'); expect(f.shake).toMatchObject({ from: 'bed', at: '2026-12-24' })
    expect(cleanFood(JSON.parse(JSON.stringify(f)))).toMatchObject({ main: 'lean', shake: { from: 'bed' } })
    expect(setMain(f, undefined)).not.toHaveProperty('main')
  })
})
