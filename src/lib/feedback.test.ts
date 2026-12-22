import { describe, expect, it } from 'vitest'
import { MEASURE } from '../data/measure'
import { PARTS } from './daycheck'
import { cleanNotes, shareText, type Note } from './feedback'

const n: Note = { id: 'a', kind: 'problem', text: ' The timer stops ', date: '2026-12-22' }
describe('notes', () => {
  it('shares only the notes and the version', () => {
    expect(shareText([n, { ...n, id: 'b', kind: 'recipe', text: 'Oats' }], 'v1')).toBe('Problem: The timer stops\n\nRecipe: Oats\n\nApp version: v1')
  })
  it('drops anything odd from a backup', () => {
    expect(cleanNotes([n, { ...n, kind: 'toString' }, { ...n, text: '  ' }, { ...n, date: 'x' }, null, 4])).toEqual([n])
    expect(cleanNotes('x')).toEqual([])
    expect(cleanNotes([{ ...n, text: 'a'.repeat(5000), sent: 'yes' }])[0]).toEqual({ ...n, text: 'a'.repeat(1000) })
  })
  it('every body part has steps and a place for the tape', () => {
    for (const p of [...PARTS.map((x) => x.id), 'waist' as const]) expect(MEASURE[p].steps.length).toBeGreaterThan(3)
  })
})
