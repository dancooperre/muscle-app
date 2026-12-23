import { describe, expect, it } from 'vitest'
import { atTime, findSlot, findSlots, proposeWeek, type SlotAsk } from './freetime'
import { cleanTrainTimes, usualFor } from './traintimes'

const D = '2026-12-22', at = (t: string) => atTime(D, t), span = (a: string, b: string) => ({ start: at(a), end: at(b) })
const ask = (x: Partial<SlotAsk> = {}): SlotAsk => ({ date: D, busy: [], wake: '07:00', sleep: '23:00', prefer: '18:00', full: 60, now: at('06:00'), ...x })
const starts = (x: Partial<SlotAsk>) => findSlots(ask(x)).map((s) => s.start)

describe('the times of day they like', () => {
  it('moves the usual time only when it does not fit', () => {
    expect(usualFor(['any'], '18:00')).toBe('18:00')
    expect(usualFor(['evening', 'night'], '19:15')).toBe('19:15')
    expect(usualFor(['morning'], '18:00')).toBe('08:00')
    expect(usualFor(['morning', 'night'], '18:00')).toBe('21:00')
  })
  it("never keeps don't care together with a time of day, and drops odd values", () => {
    expect(cleanTrainTimes(['morning', 'any'])).toEqual(['any'])
    expect(cleanTrainTimes(['night', 'x', 'morning'])).toEqual(['morning', 'night'])
    expect(cleanTrainTimes([])).toBeUndefined()
    expect(cleanTrainTimes('morning')).toBeUndefined()
  })
  it('suggests a free time in the part they like, also when another part is closer to the usual time', () => {
    expect(findSlot(ask({ likes: ['morning'] }))).toEqual({ start: '11:55' })
    expect(findSlot(ask({ likes: ['morning'], prefer: '08:00', busy: [span('07:30', '09:30')] }))).toEqual({ start: '09:30' })
    expect(findSlot(ask({ likes: ['evening'], busy: [span('17:00', '20:30')] }))).toEqual({ start: '20:30' })
    expect(findSlot(ask({ likes: ['night'], prefer: '21:00' }))).toEqual({ start: '21:00' })
  })
  it('falls back to the rest of the day when that part is full', () => {
    expect(findSlot(ask({ likes: ['morning'], prefer: '08:00', busy: [span('07:00', '12:00')] }))).toEqual({ start: '12:00' })
  })
  it('works for the whole week', () => {
    expect(proposeWeek([D, '2026-12-23'], ask({ likes: ['morning'], prefer: '08:00' })).slots).toEqual({ [D]: { start: '08:00' }, '2026-12-23': { start: '08:00' } })
  })
})

describe('free times to choose from', () => {
  it('gives up to 3, in order, an hour apart, with the best one in it', () => {
    expect(starts({ likes: ['morning'], prefer: '08:00' })).toEqual(['07:00', '08:00', '09:00'])
    const any = starts({ likes: ['any'] })
    expect(any).toHaveLength(3)
    expect(any).toContain('18:00')
    expect(any.some((t) => t < '12:00')).toBe(true)
  })
  it('only offers times they like, unless nothing there is free', () => {
    for (const t of starts({ likes: ['evening'], busy: [span('18:00', '19:00')] })) expect(t >= '17:00' && t < '21:00').toBe(true)
    expect(starts({ likes: ['evening'], busy: [span('16:00', '22:30')] }).length).toBeGreaterThan(0)
  })
  it('never overlaps something in the calendar, and never a time that is over', () => {
    const busy = [span('08:10', '11:20'), span('12:00', '17:35'), span('18:10', '21:00')]
    for (const s of findSlots(ask({ busy, now: at('07:20') }))) {
      const a = at(s.start), b = a + (s.mins ?? 60) * 60_000
      expect(a).toBeGreaterThanOrEqual(at('07:20'))
      expect(busy.some((x) => x.start < b && x.end > a)).toBe(false)
    }
    expect(starts({ busy: [span('07:00', '23:00')] })).toEqual([])
  })
})
