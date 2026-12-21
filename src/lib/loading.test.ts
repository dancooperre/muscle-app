import { describe, expect, it } from 'vitest'
import { barKg, barbellLoadable, isLoadable, loadableFor, machineStep, nearest, nextAbove, platesPerSide } from './loading'
import { kgToLb, lbToKg } from './units'

const PLATES = [1.25, 2.5, 5, 10, 20]

describe('barbell loading with the plates you own', () => {
  const list = barbellLoadable(PLATES, 20)
  it('starts at the empty bar and goes up in 2.5 kg steps', () => {
    expect(list[0]).toBe(20)
    expect(list[1]).toBe(22.5)
    expect(list).toContain(60)
    expect(list).toContain(62.5)
  })
  it('only has weights the plates can make (no 21 kg)', () => {
    expect(isLoadable(list, 21)).toBe(false)
    expect(isLoadable(list, 61)).toBe(false)
  })
  it('with no plates you can only lift the bar', () => expect(barbellLoadable([], 20)).toEqual([20]))
  it('without a 1.25 the steps are 5 kg', () => {
    const l = barbellLoadable([2.5, 5, 10], 20)
    expect(l.slice(0, 3)).toEqual([20, 25, 30])
    expect(isLoadable(l, 22.5)).toBe(false)
  })
  it('EVERY loadable weight can be built from the owned plates', () => {
    for (const w of list) {
      const side = platesPerSide(w, PLATES, 20)
      expect(side, `${w} kg`).not.toBeNull()
      expect(20 + 2 * side!.reduce((a, b) => a + b, 0)).toBeCloseTo(w, 6)
      for (const p of side!) expect(PLATES).toContain(p)
    }
  })
  it('lists plates largest first', () => expect(platesPerSide(100, PLATES, 20)).toEqual([20, 20]))
  it('returns null for a weight the plates can not make', () => expect(platesPerSide(21, PLATES, 20)).toBeNull())
  it('US plates in lb work with a 45 lb bar', () => {
    const plates = [2.5, 5, 10, 25, 35, 45].map(lbToKg)
    const l = barbellLoadable(plates, barKg('imperial'))
    expect(Math.round(kgToLb(l[0]))).toBe(45)
    expect(l.map((w) => Math.round(kgToLb(w) * 10) / 10)).toContain(135)
    expect(l.map((w) => Math.round(kgToLb(w) * 10) / 10)).toContain(55)
  })
})

describe('rounding', () => {
  const l = [20, 22.5, 25, 27.5, 30]
  it('rounds to the nearest', () => expect(nearest(l, 23.4)).toBe(22.5))
  it('a tie goes to the lighter weight', () => expect(nearest(l, 23.75)).toBe(22.5))
  it('below the bar rounds up to the bar', () => expect(nearest(l, 5)).toBe(20))
  it('next above', () => {
    expect(nextAbove(l, 22.5)).toBe(25)
    expect(nextAbove(l, 30)).toBeUndefined()
  })
})

describe('other equipment', () => {
  const lo = { units: 'metric' as const, platesKg: PLATES, dumbbellsKg: [10, 6, 8, 8] }
  it('dumbbells are exactly what you own', () => expect(loadableFor('dumbbells', lo)).toEqual([6, 8, 10]))
  it('machines use 5 kg steps (10 lb in the US)', () => {
    expect(loadableFor('machines', lo).slice(0, 3)).toEqual([5, 10, 15])
    expect(machineStep('imperial')).toBeCloseTo(4.536, 3)
  })
  it('bodyweight starts at no extra load', () => expect(loadableFor('bodyweight', lo).slice(0, 3)).toEqual([0, 2.5, 5]))
})
