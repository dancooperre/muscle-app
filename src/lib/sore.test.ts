import { describe, expect, it } from 'vitest'
import { SORE_AVOID, SORE_SPOTS } from '../data/sore'
import { MOBILITY, STRETCHES } from '../data/warmups'
import { sanitizeState } from './sanitize'
import { cleanSore, reliefFor, soreUrgent, soreWarning, tapSore } from './sore'

const INJURIES = ['shoulder', 'lower back', 'knee', 'wrist', 'elbow']

describe('are you sore?', () => {
  it('has something easy to do for every spot, from moves the app really has', () => {
    for (const x of SORE_SPOTS) {
      for (const id of x.stretch) expect(STRETCHES.some((m) => m.id === id), id).toBe(true)
      for (const id of x.move) expect(MOBILITY.some((m) => m.id === id), id).toBe(true)
      const all = reliefFor(x.id)
      expect(all, x.id).toHaveLength(x.stretch.length + x.move.length + (x.roll ? 1 : 0))
      expect(all.length, x.id).toBeGreaterThan(0)
    }
  })
  it('knows for every move and roller which injuries rule it out', () => {
    const real = [...MOBILITY, ...STRETCHES].map((m) => m.id).concat(SORE_SPOTS.filter((x) => x.roll).map((x) => `roll:${x.id}`))
    for (const k of Object.keys(SORE_AVOID)) expect(real, k).toContain(k)
    for (const x of SORE_SPOTS) if (x.roll) expect(SORE_AVOID[`roll:${x.id}`], x.id).toBeTruthy()
    expect(reliefFor('quads', ['knee']).map((r) => r.name)).toEqual(['Leg swings'])
    expect(reliefFor('chest', ['shoulder'])).toEqual([])
    for (const x of SORE_SPOTS) expect(() => reliefFor(x.id, INJURIES)).not.toThrow()
  })
  it('never rolls the lower back, and never promises a cure', () => {
    expect(SORE_SPOTS.find((x) => x.id === 'lower-back')!.roll).toBeUndefined()
    const words = SORE_SPOTS.flatMap((x) => reliefFor(x.id)).map((r) => r.how).join(' ')
    expect(words).not.toMatch(/cure|heal|treat|fix/i)
  })
  it('sends people under 18 to an adult first', () => {
    for (const age of [13, 17]) { expect(soreWarning(age)).toContain('adult'); expect(soreUrgent(age)).toContain('adult') }
    for (const f of [soreWarning, soreUrgent]) { expect(f(18)).not.toContain('adult'); expect(f(18)).toContain('doctor'); expect(f(13)).toContain('doctor') }
  })
  it('taps spots on and off, and "not sore" gives way to a spot', () => {
    expect(tapSore(undefined, 'calves')).toEqual(['calves'])
    expect(tapSore(['calves'], 'chest')).toEqual(['chest', 'calves'])
    expect(tapSore([], 'chest')).toEqual(['chest'])
    expect(tapSore(['chest'], 'chest')).toBeUndefined()
  })
  it('keeps the answer with the workout, and drops odd data', () => {
    expect(cleanSore([])).toEqual([])
    for (const v of ['chest', null, ['tail'], [3]]) expect(cleanSore(v)).toBeUndefined()
    const at = (sore: unknown) => { const s = sanitizeState({ sessions: { '2026-12-21': { date: '2026-12-21', focus: 'Upper', deload: false, startedAt: 1, finishedAt: 2, exercises: [], sore } } }); return (s.sessions as Record<string, { sore?: unknown }>)['2026-12-21'] }
    expect(at(['chest', 'tail']).sore).toEqual(['chest'])
    expect(at([]).sore).toEqual([])
    expect('sore' in at('chest')).toBe(false)
  })
})
