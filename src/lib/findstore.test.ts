import { describe, expect, it } from 'vitest'
import { cleanFood } from './food'
import { findStore, mapLink, storeNamed } from './findstore'
import { KROGER_FAMILY, MORE_STORES } from '../data/morestores'
import { STORES } from '../data/stores'

describe('typing any store', () => {
  it('knows the Kroger family, also without the apostrophe or with a typo', () => {
    for (const t of ['ralphs', 'Smiths', 'king sooper', 'Haris Teeter', 'Kroger', "Fry's"]) expect(findStore(t)[0].kind, t).toBe('kroger')
  })
  it('knows other stores by the way people write them', () => {
    for (const [t, id] of [['HEB', 'heb'], ['meijers', 'meijer'], ['wall mart', 'walmart'], ['Wal-Mart', 'walmart'], ['stop and shop', 'stopandshop'], ['trader joes', 'traderjoes'], ['whole foods market', 'wholefoods'], ['publix supermarket', 'publix']]) expect(findStore(t)[0], t).toMatchObject({ kind: 'store', id })
  })
  it('keeps a name nobody knows, and never turns it into another store', () => {
    expect(findStore('Corner Market')).toEqual([{ kind: 'own', name: 'Corner Market', id: 'my:Corner Market' }])
    expect(findStore('a')).toEqual([])
    expect(findStore('Meijer').some((x) => x.kind === 'own')).toBe(false)
    const long = findStore('x'.repeat(90)).at(-1) as { id: string }
    expect(cleanFood({ days: {}, favs: [], shopping: [], store: long.id })?.store).toBe(long.id)
    expect(storeNamed('my:Corner Market')).toEqual({ id: 'my:Corner Market', name: 'Corner Market' })
    expect(mapLink('A & B')).toContain('A%20%26%20B')
  })
  it('has every store once, with a plain https site', () => {
    const all = [...STORES, ...MORE_STORES]; expect(new Set(all.map((s) => s.id)).size).toBe(all.length)
    for (const s of MORE_STORES) { const u = new URL(s.url); expect(u.protocol + u.pathname + u.search).toBe('https:/'); expect(KROGER_FAMILY).not.toContain(s.name) }
  })
})
