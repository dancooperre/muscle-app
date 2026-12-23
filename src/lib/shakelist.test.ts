import { describe, expect, it } from 'vitest'
import data from '../data/library.json'
import type { Library } from '../data/library'
import { SHAKES } from '../data/shakes'
import { MIX, shakeList } from './shakelist'
import { shakeFits } from './library'
import type { Profile } from './types'

const { shakes } = data as unknown as Library
const p = (x: Partial<Profile> = {}) => ({ age: 30, goal: 'hard', kg: 70, ...x }) as Profile
const favs = [{ id: 'fav-1', name: 'Morning mix', amounts: { 'whole-milk': 300, whey: 1, mango: 100 } }], none = { likes: [], hidden: [] }

describe('Shakes in Meals', () => {
  it('has theirs, all of ours and every recipe that fits', () => {
    const l = shakeList(p(), { favs }, shakes, 'hard', none)
    expect(l.slice(0, 2).map((x) => x.id)).toEqual(['fav-1', `${MIX}hard`])
    expect(l.length).toBe(1 + SHAKES.length + shakes.filter((s) => shakeFits(s, p())).length)
    expect(new Set(l.map((x) => x.id)).size).toBe(l.length)
  })
  it('moves a star up, leaves out what was hidden, and searches names and ingredients', () => {
    expect(shakeList(p(), { favs }, shakes, 'hard', { ...none, likes: [`${MIX}bed`] })[0].id).toBe(`${MIX}bed`)
    expect(shakeList(p(), { favs }, shakes, 'hard', { ...none, hidden: ['fav-1'] }).some((x) => x.id === 'fav-1')).toBe(false)
    expect(shakeList(p(), { favs }, shakes, 'hard', { ...none, likes: ['fav-1'] }, { liked: true }).map((x) => x.id)).toEqual(['fav-1'])
    expect(shakeList(p(), { favs }, shakes, 'hard', none, { q: 'mango' }).map((x) => x.id)).toContain('fav-1')
    expect(shakeList(p(), { favs }, shakes, 'hard', none, { q: 'shake' }).length).toBeGreaterThan(SHAKES.length)
    expect(shakeList(p(), { favs }, shakes, 'hard', none, { q: 'lasagna' })).toEqual([])
  })
  it('counts no powder for someone young who never used it, and no milk for a milk allergy', () => {
    const used = shakeList(p({ age: 15, teenPowder: true }), { favs: [] }, [], 'hard', none)[0], teen = shakeList(p({ age: 15 }), { favs: [] }, [], 'hard', none)[0]
    expect(teen.protein).toBeLessThan(used.protein - 10)
    for (const x of shakeList(p({ allergies: ['milk'] }), { favs: [] }, shakes, 'dairy-free', none)) expect(x.recipe?.contains ?? []).not.toContain('dairy')
  })
})
