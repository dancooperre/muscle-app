import { describe, expect, it } from 'vitest'
import { MEASURE } from '../data/measure'
import { PARTS } from './daycheck'
import { cleanNotes, isCode, newCode, shareText, withCodes, type Note } from './feedback'
import LIST from '../data/fixed.json'
import { doneNotes, openNotes, readFixes, stillThere } from './fixed'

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

describe('we fixed it', () => {
  const mine = withCodes([{ ...n, sent: true }, { ...n, id: 'b', text: 'Bigger buttons', kind: 'idea', sent: true }]), fixes = readFixes([{ code: ` ${mine[0].code!.toLowerCase()} `, say: 'The timer keeps going.' }])
  it('gives every shared note its own code, once', () => {
    expect(new Set(Array.from({ length: 500 }, newCode)).size).toBe(500)
    expect(mine.every((x) => isCode(x.code))).toBe(true)
    expect(withCodes(mine)).toEqual(mine)
    expect(shareText(mine.slice(0, 1), 'v1')).toBe(`Problem ${mine[0].code}: The timer stops\n\nApp version: v1`)
    expect(cleanNotes(mine)).toEqual(mine)
    expect(cleanNotes([{ ...mine[0], code: '<b>' }])[0].code).toBeUndefined()
  })
  it('tells the person who wrote it, and takes it off the list', () => {
    expect(doneNotes(mine, fixes)).toEqual([{ note: mine[0], say: 'The timer keeps going.' }])
    expect(openNotes(mine, fixes)).toEqual([mine[1]])
    expect(doneNotes([n], fixes)).toEqual([]) // someone else's note, or one that was never shared
  })
  it('comes back as a new note when it is not right yet', () => {
    const back = stillThere(mine, 'a', '2026-12-24')
    expect(openNotes(back, fixes)).toHaveLength(2)
    expect(back[0]).toEqual({ id: 'a', kind: 'problem', date: '2026-12-24', text: 'Still not right:  The timer stops ' })
    expect(stillThere(back, 'a', '2026-12-25')[0].text).toBe(back[0].text)
  })
  it('passes over lines that make no sense', () => expect(readFixes([null, 4, { code: 'x', say: 'a' }, { code: mine[0].code }, { code: mine[0].code, say: ' ' }])).toEqual([]))
  it('the list itself is in order', () => {
    const list = LIST.fixed as { code: string; say: string }[], read = readFixes(list)
    expect(read).toHaveLength(list.length)
    expect(new Set(read.map((f) => f.code)).size).toBe(read.length)
    for (const f of read) expect(f.say.length).toBeLessThanOrEqual(140)
  })
})
