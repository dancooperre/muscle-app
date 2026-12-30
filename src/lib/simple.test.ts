import { describe, expect, it } from 'vitest'
import { SIMPLE, shownAsk } from './simple'

describe('the simple layout', () => {
  it('is off unless a build asks for it', () => expect(SIMPLE).toBe(false))
  it('shows one question at a time and never runs past the last', () => {
    expect(shownAsk([], 0)).toBeUndefined()
    expect(shownAsk([2, 5], 0)).toBe(2)
    expect(shownAsk([2, 5], 1)).toBe(5)
    expect(shownAsk([2, 5], 2)).toBe(2)
    expect(shownAsk([5], 1)).toBe(5)
  })
})
