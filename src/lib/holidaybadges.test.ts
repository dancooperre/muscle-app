import { existsSync } from 'node:fs'
import { describe, expect, it } from 'vitest'
import { artFor } from '../data/badgeart'
import { holidayBadges } from './holidaybadges'
import { HOLIDAY_IDS } from './holidays'
import { earned, type Source } from './milestones'

const lift = (date: string) => ({ id: date, date, lift: { what: 'Upper' } })
const src = (...dates: string[]) => ({ sessions: {}, logs: dates.map(lift), weights: {}, planner: {} }) as unknown as Source
describe('holiday badges', () => {
  it('has one for every holiday, each with its own drawing', () => {
    const all = holidayBadges([], '2026-12-24')
    expect(all).toHaveLength(HOLIDAY_IDS.length)
    for (const b of all) { const f = artFor(b.id); expect(f, b.id).toBeTruthy(); expect(existsSync(`public/badges/${f}.svg`) && existsSync(`public/badges/${f}-locked.svg`), b.id).toBe(true) }
    expect(all.slice(0, 3).map((b) => [b.id, b.next])).toEqual([['holiday:xmaseve', '2026-12-24'], ['holiday:christmas', '2026-12-25'], ['holiday:nye', '2026-12-31']])
  })
  it('a workout on the day earns it once, on the first time', () => {
    const got = earned(src('2026-12-24', '2027-03-28', '2027-11-25', '2027-12-24', '2027-12-23'), '2027-12-30').filter((b) => b.kind === 'holiday')
    expect(got.map((b) => [b.id, b.date])).toEqual([['holiday:xmaseve', '2026-12-24'], ['holiday:easter', '2027-03-28'], ['holiday:thanksgiving', '2027-11-25']])
    expect(got[0].text).toBe('You worked out on Christmas Eve, 2 years so far.')
  })
  it('a normal day gives none, and two holidays on one day give both', () => {
    expect(earned(src('2026-12-22'), '2026-12-30').some((b) => b.kind === 'holiday')).toBe(false)
    expect(holidayBadges(['2033-06-19'], '2033-06-20').filter((b) => b.date).map((b) => b.id).sort()).toEqual(['holiday:fathers', 'holiday:juneteenth'])
  })
})
