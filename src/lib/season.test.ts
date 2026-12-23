import { describe, expect, it } from 'vitest'
import { TESTS, testOf } from '../data/tests'
import { SPORTS } from '../data/sports'
import { blocksFor, cleanFull, liftText, sizeGoal, weightOn, workWeek, type WorkSource } from './fullplan'
import { addResult, aimFor, behindOf, cleanResults, compared, dropResult, example, readResult, standing } from './results'
import { extrasFor, foodFor, phaseOf, plusDays, preWeek, seasonDue, switchSeason, volumeFor, type Phase } from './season'
import { cleanSport } from './sportplan'
import type { Profile } from './types'

const today = '2026-12-23'
const sport = { id: 'football', pos: 'lb', on: true, season: 'off' as const }
const p = { sex: 'male', age: 20, weightKg: 80, heightCm: 180, level: 'intermediate', goal: 'lean', focus: 'both', daysPerWeek: 4, days: [1, 2, 4, 5], sessionMins: 60, equipment: ['barbell', 'dumbbells', 'machines', 'cables', 'pullup'], injuries: [], allergies: [], platesKg: [1.25, 2.5, 5, 10, 20], dumbbellsKg: [5, 10, 15, 20, 25, 30], sport } as unknown as Profile
const src = { planner: { times: {}, slots: {}, asked: {} }, swaps: {}, progress: {}, units: 'imperial', rotate: true, moves: {}, logs: [], activities: [], prefs: {}, weeks: {}, sessions: {}, tuning: { kcal: 0 }, availability: {}, dayModes: {}, dayMins: {} } as unknown as WorkSource

describe('seasons', () => {
  it('has a getting ready phase in the last 6 weeks, and asks on the day itself', () => {
    expect(phaseOf({ season: 'off' }, today)).toBe('off')
    expect(phaseOf({ season: 'off', turn: plusDays(today, 43) }, today)).toBe('off')
    expect(phaseOf({ season: 'off', turn: plusDays(today, 42) }, today)).toBe('pre')
    expect(phaseOf({ season: 'in', turn: plusDays(today, 10) }, today)).toBe('in')
    expect([42, 35, 1].map((n) => preWeek({ season: 'off', turn: plusDays(today, n) }, today))).toEqual([1, 2, 6])
    const due = { season: 'off' as const, turn: today }
    expect(seasonDue(due, today)).toBe(true); expect(phaseOf(due, today)).not.toBe('in')
    expect(phaseOf(null, today)).toBeUndefined()
  })
  it('changes the amount of work only for people who said yes, and not for beginners, children or fat loss', () => {
    expect(volumeFor(p, today)).toBe('more')
    expect(volumeFor({ ...p, sport: { ...sport, season: 'in' } }, today)).toBe('less')
    for (const x of [{ sport: { ...sport, on: false } }, { level: 'new' }, { age: 13 }, { goal: 'cut' }]) expect(volumeFor({ ...p, ...x } as Profile, today)).toBeUndefined()
  })
  it('gives every position a rest day and something to do, with no numbers on food under 18', () => {
    for (const s of SPORTS) for (const x of s.positions) for (const phase of ['off', 'pre', 'in'] as Phase[]) for (const age of [12, 15, 30]) {
      const q = { ...p, age, sport: { id: s.id, pos: x.id, on: true } }, ids = extrasFor(q, phase, { units: 'imperial' }).map((e) => e.id)
      expect(ids).toContain('run'); expect(ids).toContain('rest')
      if (age < 18) expect(foodFor(q, phase, true).join(' ')).not.toMatch(/\d+ g\b|kcal|calorie/)
    }
  })
  it('switches in one tap, and tapping back brings a coming date back', () => {
    const turn = plusDays(today, 60), was = { ...sport, turn }, now = switchSeason(was, 'in', undefined, today)
    expect(now).toEqual({ ...sport, season: 'in', turn: undefined }); expect(volumeFor({ ...p, sport: now }, today)).toBe('less')
    expect(switchSeason(now, 'off', turn, today)).toEqual(was); expect(switchSeason(now, 'off', today, today).turn).toBeUndefined()
  })
  it('keeps only a real season and day', () => {
    expect(cleanSport({ ...sport, turn: '2027-08-20' })).toEqual({ ...sport, turn: '2027-08-20' })
    expect(cleanSport({ ...sport, season: 'x', turn: '2027-08-20' })).toEqual({ id: 'football', pos: 'lb', on: true })
    expect(cleanSport({ ...sport, turn: 'soon' })).toEqual(sport)
  })
})

describe('sport test results', () => {
  it('reads what people type and refuses what can not be right', () => {
    const dash = testOf('dash40')
    expect(readResult(dash, '5,1', 'imperial')).toBe(5.1)
    for (const x of ['', '0', '51', 'fast', '-5']) expect(readResult(dash, x, 'imperial')).toBeUndefined()
    expect(readResult(testOf('mile'), '7:30', 'imperial')).toBe(450)
    expect(readResult(testOf('vertical'), '20', 'imperial')).toBeCloseTo(50.8)
    for (const t of TESTS) for (const u of ['imperial', 'metric'] as const) expect(readResult(t, example(t, u), u), t.id).toBeDefined()
  })
  it('never mixes a stopwatch with an electronic timer, and calls small differences the same', () => {
    let r = addResult({}, 'dash40', { d: '2026-10-01', v: 5.1, hand: true })
    r = addResult(r, 'dash40', { d: '2026-11-01', v: 5.3 })
    expect(standing('dash40', r.dash40)!.first).toBeUndefined()
    r = addResult(r, 'dash40', { d: '2026-12-01', v: 5.0, hand: true })
    expect(standing('dash40', r.dash40)).toMatchObject({ change: 'same', best: { v: 5 } })
    r = addResult(r, 'dash40', { d: '2026-12-20', v: 4.9, hand: true })
    expect(standing('dash40', r.dash40)!.change).toBe('better')
    expect(aimFor('dash40', { d: today, v: 5 })).toEqual([4.85, 4.95])
    for (const x of [...r.dash40!]) r = dropResult(r, 'dash40', x)
    expect(r).toEqual({})
  })
  it('compares only with the group that was tested', () => {
    const r = { d: today, v: 5, hand: true }
    expect(compared(p, 'dash40', r)!.v).toBe(5.25)
    expect(compared({ ...p, sex: 'female' }, 'dash40', r)).toBeUndefined()
    expect(compared({ ...p, age: 16 }, 'dash40', { ...r, v: 6 })!.level).toBe('older')
    expect(behindOf({ ...p, age: 16 }, { dash40: [{ ...r, v: 6 }] }).size).toBe(0); expect(behindOf(p, { dash40: [{ ...r, v: 6 }] }).size).toBe(1)
    expect(compared({ ...p, age: 13 }, 'dash40', r)).toBeUndefined()
  })
  it('throws away broken saved results', () => {
    expect(cleanResults({ dash40: [{ d: today, v: 5 }, { d: 'x', v: 5 }, { d: today, v: 500 }, null], nope: [{ d: today, v: 1 }] })).toEqual({ dash40: [{ d: today, v: 5 }] })
    expect(cleanResults('x')).toEqual({})
    expect(cleanFull({ since: today, kg: 80 })).toEqual({ since: today, kg: 80 }); expect(cleanFull({ since: today, kg: 'x' })).toBeUndefined()
  })
})

describe('the full plan', () => {
  it('runs from off season to getting ready to the season, without a gap', () => {
    const turn = plusDays(today, 100), b = blocksFor({ ...sport, turn }, today)
    expect(b.map((x) => x.phase)).toEqual(['off', 'pre', 'in'])
    expect(b[0].from).toBe(today); expect(b[2].from).toBe(turn)
    for (let i = 1; i < b.length; i++) expect(b[i].from).toBe(b[i - 1].to)
    expect(blocksFor({ ...sport, season: 'in', turn }, today).map((x) => x.phase)).toEqual(['in', 'off'])
    expect(blocksFor(null, today)).toHaveLength(1)
  })
  it('keeps the same days in every season, with less lifting in season', () => {
    const [off, pre, inn] = (['off', 'pre', 'in'] as Phase[]).map((x) => workWeek(p, src, x, today))
    const sets = (w: typeof off) => w.reduce((n, d) => n + d.list.reduce((a, x) => a + x.sets.length, 0), 0)
    expect(off).toHaveLength(4)
    expect(inn.map((d) => d.name)).toEqual(off.map((d) => d.name)); expect(pre.map((d) => d.title)).toEqual(off.map((d) => d.title))
    expect(sets(inn)).toBeLessThan(sets(pre)); expect(sets(pre)).toBeLessThanOrEqual(sets(off))
    expect(inn.every((d) => d.list.length >= 3 && d.list.every((x) => x.sets.length <= 2))).toBe(true)
    expect(liftText(off[0].list[0])).toMatch(/, \d sets of \d+ to \d+/)
  })
  it('never shows a weight to reach under 18', () => {
    expect(weightOn({ ...p, age: 17 }, today, plusDays(today, 84))).toBeUndefined(); expect(sizeGoal({ ...p, age: 17 })).toBeUndefined()
    const [a, b] = weightOn(p, today, plusDays(today, 84))!
    expect(a).toBeGreaterThan(80); expect(b).toBeGreaterThan(a); expect(b).toBeLessThan(88)
  })
})
