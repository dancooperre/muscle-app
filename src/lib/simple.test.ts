import { describe, expect, it } from 'vitest'
import { SETTINGS } from '../data/tabs'
import { MORE_PARTS, findParts, TEST, shownAsk, whereIs } from './simple'

describe('the simple layout', () => {
  it('is off unless a build asks for it', () => expect(TEST).toBe(false))
  it('shows one question at a time and never runs past the last', () => {
    expect(shownAsk([], 0)).toBeUndefined()
    expect(shownAsk([2, 5], 0)).toBe(2)
    expect(shownAsk([2, 5], 1)).toBe(5)
    expect(shownAsk([2, 5], 2)).toBe(2)
    expect(shownAsk([5], 1)).toBe(5)
  })
  it('has 6 buttons in Settings, and every setting has exactly one of them', () => {
    expect(MORE_PARTS).toHaveLength(6)
    expect(MORE_PARTS.flatMap((x) => x.sections).sort()).toEqual(Object.keys(SETTINGS).sort())
  })
  it('the search in Settings finds a setting by its name', () => {
    expect(findParts('units').map((x) => x.id)).toEqual(['look'])
    expect(findParts('  ')).toEqual([])
  })
  const all = { tabs: true, parts: true }
  it('Help still finds what moved into a part', () => {
    expect(whereIs('/more', 'set-gym', all)).toBe('/more?part=workouts')
    expect(whereIs('/eat', 'today-shake', all)).toBe('/eat?part=shakes')
    expect(whereIs('/eat', 'eat', all)).toBe('/eat')
    expect(whereIs('/plan', 'list', all)).toBe('/plan')
  })
})
