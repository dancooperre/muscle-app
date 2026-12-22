import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { ageOn, atAge, crossed, readBirth } from './age'
import { describe as answer, isAnswered } from './answers'
import { goalsFor } from './goals'
import { sanitizeProfile } from './sanitize'
import { canHave } from './shakes'
import { INGREDIENTS } from '../data/shakes'
import { screens, steps } from '../data/quiz'
import { useStore } from '../store'
import type { Profile } from './types'

describe('age from the birth date', () => {
  it('changes on the birthday, not a day early', () => {
    expect(ageOn('2008-12-23', '2026-12-22')).toBe(17); expect(ageOn('2008-12-23', '2026-12-23')).toBe(18)
    expect(ageOn('2008-02-29', '2026-02-28')).toBe(17); expect(ageOn('2008-02-29', '2026-03-01')).toBe(18)
  })
  it('reads what was typed, and refuses dates that do not exist', () => {
    const T = '2026-12-22'
    expect(readBirth('1', '5', '2009', T)).toEqual({ ok: true, birth: '2009-01-05', age: 17 })
    for (const [m, d, y] of [['2', '30', '2000'], ['1', '1', '2027'], ['1', '1', '1900'], ['12', '23', '2026']]) expect(readBirth(m, d, y, T), `${m}/${d}/${y}`).toEqual({ ok: false, why: 'wrong' })
    for (const [m, d, y] of [['', '1', '2000'], ['1', '', '2000'], ['1', '1', '200']]) expect(readBirth(m, d, y, T)).toEqual({ ok: false, why: 'empty' })
  })
  it('stops under 13, and hands back no date to save', () => {
    expect(readBirth('12', '23', '2013', '2026-12-22')).toEqual({ ok: false, why: 'young' })
    expect(readBirth('12', '22', '2013', '2026-12-22')).toMatchObject({ ok: true, age: 13 })
  })
  it('knows when more of the app opens', () => {
    expect([crossed(17, 18), crossed(13, 14), crossed(13, 19), crossed(18, 19), crossed(undefined, 18), crossed(20, 17)]).toEqual([18, 14, 18, undefined, undefined, undefined])
  })
})

describe('the question', () => {
  const q = steps.find((s) => s.id === 'age')!
  it('comes before anything else is asked, and has no age filled in', () => {
    expect(screens[0].members[0].id).toBe('age')
    expect(q.kind).toBe('birth'); expect(q).not.toHaveProperty('fallback')
  })
  it('someone who gave their age before does not have to answer again', () => {
    expect(isAnswered(q, { age: 30 }, true)).toBe(true); expect(isAnswered(q, {}, true)).toBe(false)
    expect(answer(q, { age: 30 }, 'metric')).toBe('30 years')
    expect(answer(q, { age: 17, birth: '2009-01-05' }, 'metric')).toBe('Jan 5, 2009 (17 years)')
  })
  it('drops a damaged date and keeps the age', () => {
    expect(sanitizeProfile({ age: 20, birth: 'yesterday' })).toEqual({ age: 20 })
    expect(sanitizeProfile({ age: 20, birth: '2006-02-31' }).birth).toBeUndefined()
    expect(sanitizeProfile({ age: 20, birth: '2006-02-03' }).birth).toBe('2006-02-03')
  })
})

describe('birthdays', () => {
  beforeEach(() => { vi.useFakeTimers(); useStore.setState({ grown: undefined, done: true, profile: {} }) })
  afterEach(() => { vi.useRealTimers() })
  it('18 opens the adult goals and creatine, by itself, and is told once', () => {
    vi.setSystemTime(new Date(2026, 11, 22, 9))
    const s = () => useStore.getState()
    s().setBirth('2008-12-23')
    expect(s().profile.age).toBe(17); expect(goalsFor(s().profile.age)).not.toContain('cut'); expect(canHave(INGREDIENTS.creatine, s().profile)).toBe(false)
    s().refreshAge(); expect(s().grown).toBeUndefined()
    vi.setSystemTime(new Date(2026, 11, 23, 0, 1))
    s().refreshAge()
    expect(s().profile.age).toBe(18); expect(s().grown).toBe(18); expect(goalsFor(18)).toContain('cut'); expect(canHave(INGREDIENTS.creatine, s().profile)).toBe(true)
    s().clearGrown(); s().refreshAge(); expect(s().grown).toBeUndefined()
  })
  it('without a birth date the age stays as it is', () => {
    useStore.setState({ profile: { age: 17 } }); useStore.getState().refreshAge()
    expect(useStore.getState().profile).toEqual({ age: 17 })
  })
  it('a corrected date that makes someone younger also moves the goal', () => {
    expect(atAge({ birth: '2010-01-01', age: 30, goal: 'cut' } as Partial<Profile>, '2026-12-22')).toMatchObject({ age: 16, goal: 'lean' })
  })
})
