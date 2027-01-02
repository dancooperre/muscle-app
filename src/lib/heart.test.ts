import { describe, expect, it } from 'vitest'
import { badReason, cleanChecks, isBadDay } from './daycheck'
import { TAPS, addTap, asksHeart, paceLine, paceOf, pulseOf, regularOf, walkOf } from './heart'
import { addAnswer, cleanTracker, linesOf, type Seen, type Tracker } from './tracker'
import { addDays, parseYmd, ymd } from './week'

const T = '2027-01-31', at = (n: number) => ymd(addDays(parseYmd(T), -n))
/** The newest first: today, yesterday and so on. */
const rests = (...l: (number | undefined)[]): Seen[] => l.map((rest, n) => ({ date: at(n), rest })).filter((d) => d.rest !== undefined)
const same = (n: number, v: number) => Array<number>(n).fill(v)

describe('their regular heartbeat', () => {
  it('says nothing before 5 days, then the middle of 30 days', () => {
    expect(regularOf(rests(60, 61, 62, 60), T)).toEqual({ days: 4 })
    expect(regularOf(rests(60, 61, 62, 60, 90), T)).toMatchObject({ bpm: 61, from: 56, to: 66 })
    expect(regularOf(rests(...same(30, 60), ...same(10, 90)), T).bpm).toBe(60)
    expect(regularOf([...rests(...same(6, 60)), { date: '2027-02-03', rest: 120 }], T).bpm).toBe(60) // never a day to come
  })
  it('sees a clearly faster morning, but not a normal one, and only today', () => {
    expect(regularOf(rests(65, ...same(8, 60)), T).up).toBeUndefined()
    expect(regularOf(rests(67, ...same(8, 60)), T).up).toEqual({ bpm: 67, over: 7, days: 1 })
    expect(regularOf(rests(68, 67, ...same(12, 60)), T).up).toMatchObject({ days: 2 })
    expect(regularOf(rests(undefined, 75, ...same(8, 60)), T).up).toBeUndefined()
    // someone whose heart moves a lot gets more room, at most 10
    expect(regularOf(rests(69, 50, 70, 52, 68, 60, 54, 66), T).up).toBeUndefined()
  })
  it('sees a slow change over weeks', () => {
    expect(regularOf(rests(...same(14, 56), ...same(20, 62)), T).change).toBe(-6)
    expect(regularOf(rests(...same(14, 60), ...same(20, 62)), T).change).toBeUndefined()
  })
  it('sends people to a doctor for what is not normal', () => {
    expect([regularOf(rests(...same(6, 104)), T).talk, regularOf(rests(...same(6, 72)), T).talk, regularOf(rests(...same(6, 48)), T).talk]).toEqual(['high', undefined, 'low'])
  })
})
describe('what it is used for', () => {
  const up = regularOf(rests(70, ...same(8, 60)), T)
  it('asks once, changes nothing by itself, and never asks on a day that is easier already', () => {
    expect(asksHeart(up, undefined, 30)).toBe(true); expect(isBadDay({}, 30)).toBe(false)
    expect([asksHeart(up, { heart: 'keep' }, 30), asksHeart(up, { hours: 4 }, 30), asksHeart(up, { full: true }, 30)]).toEqual([false, false, false])
    expect([isBadDay({ heart: 'easy' }, 30), isBadDay({ heart: 'keep' }, 30), badReason({ heart: 'easy' })]).toEqual([true, false, 'your resting heart rate is up'])
    expect(cleanChecks({ [T]: { heart: 'easy' }, [at(1)]: { heart: 'x' } })).toEqual({ [T]: { heart: 'easy' }, [at(1)]: {} })
  })
  it('gives a pace to adults only, and not when a doctor comes first', () => {
    const r = regularOf(rests(...same(6, 60)), T) // 30 years: highest 186, room 126
    expect(paceOf(r, { age: 30 })).toEqual({ easy: [110, 134], hard: [136, 166] })
    expect(paceLine('zone2', paceOf(r, { age: 30 }))).toContain('110 to 134')
    expect([paceOf(r, { age: 17 }), paceOf(r, {}), paceOf({ days: 2 }, { age: 30 }), paceOf(r, { age: 30, health: { at: T, see: true } }), paceOf(regularOf(rests(...same(6, 104)), T), { age: 30 })]).toEqual([undefined, undefined, undefined, undefined, undefined])
    expect(paceOf(r, { age: 30, health: { at: T, see: true, ok: T } })).toBeDefined()
    expect(paceLine('zone2', undefined)).toBe('')
  })
  it('counts walking over whole days', () => {
    const days = (l: number[]): Seen[] => l.map((steps, n) => ({ date: at(n), steps }))
    expect(walkOf(days([500, ...same(7, 8000), ...same(7, 6000)]), T)).toEqual({ today: 500, usual: 8000, change: 2000 })
    expect(walkOf(days([500, 8000]), T)).toEqual({ today: 500 })
  })
  it('counts a pulse from taps, also with one tap too late', () => {
    const taps = Array.from({ length: TAPS }, (_, i) => i * 1000 + (i === 7 ? 200 : 0))
    expect(pulseOf(taps)).toBe(60); expect(pulseOf(taps.slice(1))).toBeUndefined()
    expect(pulseOf(taps.map((t) => t / 20))).toBeUndefined() // nobody has 1,200
    expect(addTap([0, 1000], 9000)).toEqual([9000]); expect(addTap([0, 1000], 2000)).toEqual([0, 1000, 2000])
  })
})
describe('the day of a watch in half hours', () => {
  const sec = (d: string, h: number, m = 0) => { const x = parseYmd(d); x.setHours(h, m); return x.getTime() / 1000 }, none: Tracker = { with: 'google', days: {} }
  it('puts them on the clock of the phone, and leaves out a day that is not whole', () => {
    const parts = [{ t: sec(at(1), 23), h: 50 }, { t: sec(T, 0), h: 52, s: 0 }, { t: sec(T, 13, 30), h: 90, s: 800 }], l = linesOf({ parts, since: sec(at(1), 5) })
    expect(Object.keys(l)).toEqual([T])
    expect([l[T].beats![0], l[T].beats![27], l[T].walk![27], l[T].beats![1]]).toEqual([52, 90, 800, null])
    expect(linesOf({})).toEqual({})
  })
  it('keeps 14 days of them, all other numbers, and nothing under 18', () => {
    const many: Tracker = { with: 'google', days: Object.fromEntries(Array.from({ length: 20 }, (_, n) => [at(n), { steps: 100, beats: Array(48).fill(60) }])) }, c = cleanTracker(JSON.parse(JSON.stringify(many)))!
    expect(Object.values(c.days).filter((d) => d.beats)).toHaveLength(14); expect(c.days[T].beats).toBeDefined(); expect(Object.keys(c.days)).toHaveLength(20)
    expect(addAnswer(none, { parts: [{ t: sec(T, 9), h: 60 }], since: 0 }, true).days).toEqual({})
    expect(cleanTracker({ with: 'google', days: { [T]: { beats: [60], walk: Array(48).fill('x') } } })!.days).toEqual({})
  })
})
