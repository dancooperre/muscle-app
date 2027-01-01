import { describe, expect, it } from 'vitest'
import type { Best } from './records'
import type { Daily } from './trend'
import { averageIn, bestSeries, gainIn, lastSeries, marks, periodAt, pieces, piecesOf, weightSeries } from './spans'
import { addDays, parseYmd, ymd } from './week'

const today = '2026-12-31' // a Thursday
const span = (from: string, to: string, kg: (k: number) => number): Daily => { const o: Daily = {}; for (let d = from, k = 0; d <= to; d = ymd(addDays(parseYmd(d), 1)), k++) o[d] = kg(k); return o }

describe('real calendar time', () => {
  it('a week runs from Monday to Sunday', () => {
    expect(periodAt('week', today, today)).toMatchObject({ from: '2026-12-28', to: '2027-01-03' })
    expect(periodAt('week', '2026-12-27', today)).toMatchObject({ from: '2026-12-21', to: '2026-12-27' })
    expect(periodAt('week', '2026-12-28', today)).toMatchObject({ from: '2026-12-28' })
    expect(periodAt('week', today, today, -1)).toMatchObject({ from: '2026-12-21', to: '2026-12-27', label: 'Last week' })
  })
  it('a month has as many days as it really has', () => {
    expect(periodAt('month', today, today)).toMatchObject({ from: '2026-12-01', to: '2026-12-31', label: 'December', days: 'December, 31 days' })
    expect(periodAt('month', today, today, -1)).toMatchObject({ to: '2026-11-30' }) // not December again, from the 31st
    expect(periodAt('month', '2026-02-10', today).to).toBe('2026-02-28')
    expect(periodAt('month', '2028-02-10', today).to).toBe('2028-02-29')
    expect(periodAt('month', '2027-01-31', today, -1)).toMatchObject({ from: '2026-12-01', days: 'December 2026, 31 days' })
  })
  it('then the year and the total', () => {
    expect(periodAt('year', today, today)).toMatchObject({ from: '2026-01-01', to: '2026-12-31', label: '2026' })
    expect(periodAt('total', today, '2025-10-03')).toMatchObject({ from: '2025-10-03', to: today, days: 'Since Oct 3, 2025' })
  })
  it('the marks under a chart cover the whole time', () => {
    expect(marks(periodAt('week', today, today))).toHaveLength(7)
    expect(marks(periodAt('month', '2026-02-10', today))!.pop()).toBe('2026-02-28')
  })
})
describe('gains', () => {
  it('a finished week compares its Monday to Sunday with the one before', () => {
    const w = { ...span('2026-12-14', '2026-12-20', () => 80), ...span('2026-12-21', '2026-12-27', () => 80.5) }
    expect(gainIn(weightSeries(w), periodAt('week', '2026-12-27', today), today)).toBeCloseTo(0.5)
  })
  it('the months of a year add up to the year', () => {
    const s = weightSeries(span('2026-01-01', today, (k) => 70 + k * 0.01)), y = periodAt('year', today, today), l = pieces(s, y, today)
    expect(l).toHaveLength(12)
    expect(l[0].label).toBe('December')
    // January starts from the first number they have, so nothing is counted twice
    expect(l.reduce((a, x) => a + x.gain, 0)).toBeCloseTo(gainIn(s, y, today)!)
  })
  it('says nothing without numbers to compare', () => {
    expect(gainIn(weightSeries({}), periodAt('week', today, today), today)).toBeUndefined()
    expect(gainIn(weightSeries({ [today]: 80 }), periodAt('month', today, today), today)).toBeUndefined()
    // an old number does not make this week's gain: they could have gained it in months
    expect(gainIn(weightSeries({ '2026-06-01': 70, [today]: 80 }), periodAt('week', today, today), today)).toBeUndefined()
    expect(pieces(weightSeries({}), periodAt('total', today, today), today)).toEqual([])
  })
  it('a waist once a month counts from the last one', () => {
    const s = lastSeries({ '2026-11-10': 85, '2026-12-10': 84 })
    expect(gainIn(s, periodAt('month', today, today), today)).toBe(-1)
    expect(gainIn(s, periodAt('week', today, today), today)).toBeUndefined()
  })
  it('a light day is never a loss on a lift', () => {
    const b = (date: string, max: number): Best => ({ date, kg: max, reps: 1, max }), s = bestSeries([b('2026-11-10', 100), b('2026-12-10', 110), b('2026-12-29', 90)], (x) => x.max)
    expect(gainIn(s, periodAt('month', today, today), today)).toBe(10)
    expect(gainIn(s, periodAt('week', today, today), today)).toBe(0)
  })
  it('sleep is an average, not a gain', () => expect(averageIn({ '2026-12-27': 4, '2026-12-28': 7, '2026-12-29': 8 }, periodAt('week', today, today))).toBe(7.5))
  it('a year of sleep month by month is an average of each month', () => {
    const w = { '2026-11-10': 6, '2026-11-11': 8, '2026-12-28': 9 }
    expect(piecesOf(periodAt('year', today, today), today, (x) => averageIn(w, x)).map((x) => [x.label, x.gain])).toEqual([['December', 9], ['November', 7]])
  })
})
