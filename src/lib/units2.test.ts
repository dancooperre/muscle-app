import { describe, expect, it } from 'vitest'
import { cmToFtIn, fmtAmount, fmtHeight, fmtWeight, ftInToCm } from './units'

describe('height in feet and inches', () => {
  it('175 cm is 5 ft 9 in', () => expect(cmToFtIn(175)).toEqual({ ft: 5, inches: 9 }))
  it('6 ft 0 in is about 183 cm', () => expect(ftInToCm(6, 0)).toBeCloseTo(182.9, 1))
  it('round trips within an inch', () => {
    const { ft, inches } = cmToFtIn(ftInToCm(5, 11))
    expect([ft, inches]).toEqual([5, 11])
  })
  it('formats both systems', () => {
    expect(fmtHeight(175, 'metric')).toBe('175 cm')
    expect(fmtHeight(175, 'imperial')).toBe('5′ 9″')
  })
})
describe('weight', () => {
  it('formats in lb for US', () => expect(fmtWeight(80, 'imperial')).toBe('176.4 lb'))
  it('formats in kg for metric', () => expect(fmtWeight(80, 'metric')).toBe('80 kg'))
})
describe('food and shake amounts', () => {
  it('ml to fl oz', () => expect(fmtAmount(250, 'ml', 'imperial')).toBe('8.5 fl oz'))
  it('ml stays ml in metric', () => expect(fmtAmount(250, 'ml', 'metric')).toBe('250 ml'))
  it('g to oz', () => expect(fmtAmount(40, 'g', 'imperial')).toBe('1.4 oz'))
  it('spoons and scoops never change', () => {
    expect(fmtAmount(2, 'tbsp', 'imperial')).toBe('2 tbsp')
    expect(fmtAmount(1, 'scoop', 'imperial')).toBe('1 scoop')
    expect(fmtAmount(1.5, 'scoop', 'metric')).toBe('1.5 scoops')
  })
})

import { showPlate } from './units'
describe('plates', () => {
  it('keeps 1.25 kg exact', () => expect(showPlate(1.25, 'metric')).toBe(1.25))
  it('shows US plates as whole pounds', () => expect(showPlate(25 / 2.2046226218, 'imperial')).toBe(25))
})
