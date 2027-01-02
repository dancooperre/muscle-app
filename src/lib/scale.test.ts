import { describe, expect, it } from 'vitest'
import { SCALE_NUMBERS } from '../data/scale'
import { cleanScale, fmtNumber, numbersFor, readTyped, readingsOf, scaleNumber, steadySeries, typicalFor } from './scale'

const man = { sex: 'male', age: 30, heightCm: 180 } as const, woman = { sex: 'female', age: 45, heightCm: 165 } as const

describe('numbers from a scale', () => {
  it('under 18 shows no range, no calories and nothing made for adults', () => {
    for (const age of [13, 17]) {
      for (const x of SCALE_NUMBERS) expect(typicalFor(x.id, { ...man, age }, 'imperial', 70), x.id).toBeUndefined()
      expect(numbersFor(age).map((x) => x.id)).toEqual(['fat', 'muscle', 'bmi', 'water', 'bone', 'skeletal', 'protein'])
    }
    expect(numbersFor(30)).toHaveLength(SCALE_NUMBERS.length)
    expect(numbersFor(30, true).some((x) => x.id === 'bmr')).toBe(false)
  })
  it('gives the range for their age and sex, and none without a source', () => {
    expect(typicalFor('fat', man, 'metric')).toContain('8 to 20%')
    expect(typicalFor('fat', woman, 'metric')).toContain('23 to 34%')
    expect(typicalFor('fat', { ...man, age: 19 }, 'metric')).toBeUndefined()
    expect(typicalFor('fat', { ...man, age: 84 }, 'metric')).toBeUndefined()
    expect(typicalFor('muscle', man, 'metric', 80)).toContain('60 to 71 kg')
    expect(typicalFor('bone', man, 'imperial', 80)).toContain('7.3 lb')
    expect(typicalFor('bmi', { ...man, age: 19 }, 'metric')).toBeUndefined()
    expect(typicalFor('skeletal', man, 'metric')).toBeUndefined()
  })
  it('reads both ways a scale can show it', () => {
    const muscle = scaleNumber('muscle'), fat = scaleNumber('fat')
    expect(readTyped(muscle, '132.3', 'imperial')).toEqual({ ok: true, v: 60.01 })
    expect(readTyped(muscle, '75', 'imperial', true, 80)).toEqual({ ok: true, v: 60 })
    expect(readTyped(fat, '16', 'metric', true, 80)).toEqual({ ok: true, v: 20 })
    expect(readTyped(fat, '18,5', 'metric')).toEqual({ ok: true, v: 18.5 })
  })
  it('refuses what can not be right', () => {
    const muscle = scaleNumber('muscle')
    expect(readTyped(muscle, '75', 'metric', true).ok).toBe(false) // a part without a weight
    expect(readTyped(muscle, '90', 'metric', false, 80).ok).toBe(false) // more than the whole body
    for (const t of ['', '.', '185', '0']) expect(readTyped(scaleNumber('fat'), t, 'metric').ok, t).toBe(false)
  })
  it('works BMI out for adults, and a typed one goes first', () => {
    const w = { '2026-12-01': 81, '2026-12-02': 82 }
    expect(readingsOf('bmi', { bmi: { '2026-12-02': 26 } }, w, man)).toEqual({ '2026-12-01': 25, '2026-12-02': 26 })
    expect(readingsOf('bmi', {}, w, { ...man, age: 16 })).toEqual({})
  })
  it('one odd reading does not make a big change', () => {
    const s = steadySeries({ '2026-12-01': 18, '2026-12-02': 18, '2026-12-03': 24 })
    expect(s.at('2026-12-03')).toBe(20); expect(s.at('2026-12-20')).toBe(20); expect(s.at('2026-11-30')).toBeUndefined()
  })
  it('keeps good saved numbers and drops odd ones', () => {
    expect(cleanScale({ fat: { '2026-12-01': 18, '2026-12-02': 300, nope: 5 }, mood: { '2026-12-01': 5 }, water: 'x' })).toEqual({ fat: { '2026-12-01': 18 } })
    expect(cleanScale(null)).toEqual({})
  })
  it('writes them in their own units', () => {
    expect(fmtNumber(scaleNumber('fat'), 18.46, 'metric')).toBe('18.5%'); expect(fmtNumber(scaleNumber('bone'), 3.3, 'imperial')).toBe('7.3 lb'); expect(fmtNumber(scaleNumber('bmi'), 24.69, 'metric')).toBe('24.7')
  })
})
