import { describe, expect, it } from 'vitest'
import { cleanHelp } from './help'
import { LATEST, UPDATES, unseen, updateTitle } from './updates'
import { useStore } from '../store'

describe('named updates', () => {
  it('are numbered without gaps, newest first, with short names and lines', () => {
    expect(UPDATES.map((u) => u.n)).toEqual(UPDATES.map((_, i) => UPDATES.length - i))
    expect(new Set(UPDATES.map((u) => u.name)).size).toBe(UPDATES.length)
    UPDATES.forEach((u, i) => {
      expect(u.name.length, u.name).toBeLessThanOrEqual(24)
      expect(u.lines.length, u.name).toBeGreaterThanOrEqual(2); expect(u.lines.length, u.name).toBeLessThanOrEqual(3)
      for (const l of u.lines) expect(l.length, l).toBeLessThanOrEqual(90)
      if (i) expect(u.date <= UPDATES[i - 1].date, u.name).toBe(true)
    })
    expect(updateTitle({ n: 8, name: 'Bigger Bulk' })).toBe('Update 8: Bigger Bulk')
  })
  it('shows each one once', () => {
    expect(unseen(undefined).map((u) => u.n)).toEqual([LATEST])
    expect(unseen(LATEST - 2).map((u) => u.n)).toEqual([LATEST, LATEST - 1])
    expect(unseen(LATEST)).toEqual([])
  })
  it('does not greet a new person with old news', () => {
    useStore.setState({ done: false, help: { tips: [] } })
    useStore.getState().finish()
    expect(useStore.getState().help.seen).toBe(LATEST)
    useStore.getState().setHelp({ seen: 3 })
    useStore.getState().finish() // editing answers later changes nothing
    expect(useStore.getState().help.seen).toBe(3)
  })
  it('keeps only a real number', () => {
    expect(cleanHelp({ seen: 5 }).seen).toBe(5)
    for (const seen of ['5', -1, 2.5, NaN]) expect(cleanHelp({ seen }).seen).toBeUndefined()
  })
})
