import { existsSync } from 'node:fs'
import { describe, expect, it } from 'vitest'
import { artFor } from '../data/badgeart'
import { countsUpTo, monthsAfter, type Source } from './milestones'
import { majors, sections, sectionTitle } from './timeline'
import { addDays, parseYmd, ymd } from './week'

const START = '2026-01-05', on = (n: number) => ymd(addDays(parseYmd(START), n))
/** `n` workouts, one every `gap` days */
const did = (n: number, gap = 2): Source => ({ sessions: {}, weights: {}, planner: { since: START }, logs: Array.from({ length: n }, (_, k) => ({ date: on(k * gap), lift: true })) as unknown as Source['logs'] })

describe('the road', () => {
  it('starts with one section that ends at year 1, with small badges in between', () => {
    const s = sections(did(4), on(8), 3)
    expect(s).toHaveLength(1)
    expect(s[0]).toMatchObject({ title: 'Day 1 to year 1', done: false, got: 1 })
    const ids = s[0].stops.map((x) => x.id)
    expect(ids[0]).toBe('workouts:1'); expect(ids[ids.length - 1]).toBe('time:12')
    expect(ids).toEqual(expect.arrayContaining(['workouts:10', 'time:1', 'workouts:50', 'time:6', 'workouts:100', 'best']))
    expect(ids).not.toContain('time:24')
    // earned ones first, and never an empty stretch
    expect(s[0].stops.findIndex((x) => !x.got)).toBe(1)
  })
  it('opens the next section only when the last one is finished', () => {
    const s = sections(did(180), monthsAfter(START, 13), 3)
    expect(s.map((x) => [x.title, x.done])).toEqual([['Day 1 to year 1', true], ['Year 1 to year 5', false]])
    expect(s[0].stops.at(-1)!.id).toBe('time:12'); expect(s[0].stops.every((x) => x.got)).toBe(true)
    expect(s[1].stops.at(-1)!.id).toBe('time:60')
    expect(s[1].stops.map((x) => x.id)).toEqual(expect.arrayContaining(['time:24', 'time:36', 'workouts:500']))
  })
  it('has every badge exactly once over many years, and goes on in steps of 5', () => {
    const s = sections(did(1300, 3), monthsAfter(START, 129), 3), ids = s.flatMap((x) => x.stops.map((y) => y.id))
    expect(s.map((x) => x.title)).toEqual(['Day 1 to year 1', 'Year 1 to year 5', 'Year 5 to year 10', 'Year 10 to year 15'])
    expect(new Set(ids).size).toBe(ids.length)
    expect(countsUpTo(1300).every((n) => ids.includes(`workouts:${n}`))).toBe(true)
    expect(s.reduce((a, x) => a + x.workouts, 0)).toBe(1300)
    expect(sectionTitle(7)).toBe('Year 30 to year 35')
  })
  it('a year off moves the end, and removes nothing', () => {
    const s = sections(did(30), monthsAfter(START, 30), 3)
    expect(s).toHaveLength(2); expect(s[1].stops.at(-1)!.id).toBe('time:60')
  })
  it('is empty for someone who has not started, and works without a workout', () => {
    expect(sections({ sessions: {}, logs: [], weights: {}, planner: {} }, START)).toEqual([])
    expect(sections(did(0), START, 3)[0].stops.at(-1)!.id).toBe('time:12')
    expect(majors([])).toEqual([])
  })
})

describe('badge pictures', () => {
  it('every badge up to 10,000 workouts and 20 years has both pictures', () => {
    for (const id of ['best', 'time:1', 'time:6', ...countsUpTo(10000).map((n) => `workouts:${n}`), ...Array.from({ length: 20 }, (_, y) => `time:${(y + 1) * 12}`)]) {
      const f = artFor(id)
      expect(f, id).toBeTruthy()
      expect(existsSync(`public/badges/${f}.svg`) && existsSync(`public/badges/${f}-locked.svg`), id).toBe(true)
    }
    expect(artFor('time:600')).toBeUndefined()
  })
})
