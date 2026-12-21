import { describe, expect, it } from 'vitest'
import { THEME_COLOR, readChoice, resolveTheme } from './theme'

describe('theme', () => {
  it('Auto follows the phone, a pick overrides it', () => {
    expect(resolveTheme('auto', true)).toBe('dark')
    expect(resolveTheme('auto', false)).toBe('light')
    expect(resolveTheme('light', true)).toBe('light')
    expect(resolveTheme('dark', false)).toBe('dark')
  })
  it('unknown or missing saved values mean Auto', () => {
    for (const v of [null, undefined, '', 'blue', '{}']) expect(readChoice(v)).toBe('auto')
    for (const v of ['auto', 'light', 'dark'] as const) expect(readChoice(v)).toBe(v)
  })
  it('has a browser bar colour for both themes', () => {
    expect(THEME_COLOR.dark).toMatch(/^#/)
    expect(THEME_COLOR.light).toMatch(/^#/)
  })
})
