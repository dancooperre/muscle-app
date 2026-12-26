import { describe, expect, it } from 'vitest'
import { cleanFood, dropOwn, EMPTY_FOOD, type FoodState } from './food'
import { nameShake } from './myshakes'
import { autoName, drinkShake, lessPowder, mostMade, recentShakes, shakeBook, twin } from './shakebook'
import type { Profile } from './types'

const P = { age: 30, goal: 'lean', allergies: [], dislikes: '', dairyFree: false } as unknown as Profile
const mix = { 'whole-milk': 300, banana: 1 }, oats = { 'whole-milk': 300, oats: 40 }
const at = (f: FoodState, day: string, ms: number): FoodState => ({ ...f, days: { ...f.days, [day]: { ...f.days[day], log: f.days[day].log.map((x, i, l) => (i === l.length - 1 ? { ...x, at: ms } : x)) } } })

describe('my shakes', () => {
  let f = nameShake(nameShake(EMPTY_FOOD, 'a', 'Morning', mix, '2026-12-20'), 'b', 'Night', oats, '2026-12-20')
  for (const [k, day] of ['2026-12-20', '2026-12-21', '2026-12-22'].entries()) f = at(drinkShake(f, P, day, { id: 'a', name: 'Morning', amounts: mix }), day, 100 + k)
  f = at(drinkShake(f, P, '2026-12-23', { id: 'b', name: 'Night', amounts: oats }), '2026-12-23', 200)
  f = at(drinkShake(f, P, '2026-12-23', { id: 'budget', name: 'Budget', amounts: oats }), '2026-12-23', 300)
  const names = (l: { name: string }[]) => l.map((x) => x.name)
  it('has them in three folders', () => {
    const book = shakeBook(f, P)
    expect(names(book)).toEqual(['Night', 'Morning', 'Budget']) // theirs first, then ours they had
    expect(names(recentShakes(book))).toEqual(['Budget', 'Night', 'Morning'])
    expect(names(mostMade(book))).toEqual(['Morning']); expect(mostMade(book)[0].times).toBe(3)
    expect(book.map((x) => x.mine)).toEqual([true, true, false])
  })
  it('shows one they never drank only under All, and nothing when there is nothing', () => {
    const g = nameShake(EMPTY_FOOD, 'a', 'New', mix, '2026-12-20'), book = shakeBook(g, P)
    expect(names(book)).toEqual(['New']); expect(recentShakes(book)).toEqual([]); expect(mostMade(book)).toEqual([]); expect(shakeBook(EMPTY_FOOD, P)).toEqual([])
  })
  it('leaves out what they can not have', () => { expect(shakeBook(f, { ...P, dairyFree: true }).every((x) => !x.amounts['whole-milk'])).toBe(true) })
  it('makes it the shake of today, and remembers what went in', () => {
    expect(f.shake).toEqual({ from: 'budget', amounts: oats, at: '2026-12-23' }); expect(f.favs.find((x) => x.id === 'a')!.last).toHaveLength(3)
  })
  it('gives a shake without a name one that is free', () => {
    const n = autoName(EMPTY_FOOD, mix); expect(n).toMatch(/^Banana.* shake$/)
    expect(autoName(nameShake(EMPTY_FOOD, 'a', n, mix, '2026-12-20'), mix)).toBe(`${n} 2`)
    expect(autoName(EMPTY_FOOD, mix, 'Budget')).toBe('My Budget'); expect(autoName(EMPTY_FOOD, { 'whole-milk': 200 })).toMatch(/milk shake$/)
    expect(twin(f, { ...mix })?.id).toBe('a'); expect(twin(f, { ...mix, banana: 2 })).toBeUndefined()
  })
  it('keeps the scoops of the day under 18', () => {
    const teen = { ...P, age: 15, teenPowder: true }, x = { id: 'w', name: 'W', amounts: { 'whole-milk': 300, whey: 2 } }, d = '2026-12-24'
    expect(lessPowder(EMPTY_FOOD, teen, d, x.amounts)).toBeUndefined()
    const g = drinkShake(EMPTY_FOOD, teen, d, x)
    expect(lessPowder(g, teen, d, x.amounts)).toMatch(/no powder/)
    expect(drinkShake(g, teen, d, x).days[d].log.map((y) => y.powder ?? 0)).toEqual([2, 0])
  })
  it('keeps the shake they are making, and more than 50 saved ones', () => {
    const g: FoodState = { ...EMPTY_FOOD, draft: { from: '', amounts: mix, at: '2026-12-26' }, favs: Array.from({ length: 80 }, (_, i) => ({ id: `f${i}`, name: `S${i}`, amounts: mix })) }
    const back = cleanFood(JSON.parse(JSON.stringify(g)))
    expect(back.draft).toEqual(g.draft); expect(back.favs).toHaveLength(80)
    expect(cleanFood({ ...g, draft: { from: 1 } }).draft).toBeUndefined(); expect(dropOwn(g, 'banana').draft!.amounts).toEqual({ 'whole-milk': 300 })
  })
})
