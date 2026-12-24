import { describe, expect, it } from 'vitest'
import { INGREDIENTS, SHAKES, type Amounts } from '../data/shakes'
import { askFor, cleanHealth, HEALTH, healthDue, mayStart } from './health'
import { sanitizeState } from './sanitize'
import { honestFrom, milkIn, personalise, powderToday, stageRecipe, swapOptions } from './shakes'

describe('the health check', () => {
  it('is asked before the first workout, and again after a year', () => {
    expect(mayStart(undefined, '2026-12-24')).toBe(false)
    expect(mayStart({ at: '2026-12-24', see: false }, '2026-12-24')).toBe(true)
    expect(healthDue({ at: '2026-12-24', see: false }, '2027-12-23')).toBe(false)
    expect(mayStart({ at: '2026-12-24', see: false }, '2027-12-24')).toBe(false)
  })
  it('any tick waits for a doctor', () => {
    expect(mayStart({ at: '2026-12-24', see: true }, '2026-12-25')).toBe(false)
    expect(mayStart({ at: '2026-12-24', see: true, ok: '2026-12-25' }, '2026-12-25')).toBe(true)
    for (const x of HEALTH) expect(askFor([x.id]).length).toBeGreaterThanOrEqual(3)
    expect(askFor(['pregnant']).join()).toMatch(/how much should I eat/)
  })
  it('never keeps which answer was ticked, and drops anything damaged', () => {
    expect(cleanHealth({ at: '2026-12-24', see: true, picked: ['heart'] })).toEqual({ at: '2026-12-24', see: true })
    for (const x of [null, 5, {}, { at: 'x', see: true }, { at: '2026-12-24', see: 'no' }]) expect(cleanHealth(x)).toBeUndefined()
    expect(sanitizeState({ health: { at: 1 } }).health).toBeUndefined()
    expect(sanitizeState({ health: { at: '2026-12-24', see: false } }).health).toEqual({ at: '2026-12-24', see: false })
  })
})

describe('the Dairy-free shake', () => {
  const df = SHAKES.find((s) => s.id === 'dairy-free')!.amounts
  it('never has milk in it, at any age, for any answer and in every stage', () => {
    for (const age of [13, 14, 16, 17, 18, 30, 60]) for (const teenPowder of [true, false]) for (const dislikes of ['', 'soy', 'banana, oats', 'almond', 'tofu', 'pea', 'soy, tofu, hemp'])
      for (const allergies of [[], ['soy'], ['treenut', 'peanut'], ['gluten']] as ('soy' | 'treenut' | 'peanut' | 'gluten')[][]) {
        const p = { age, teenPowder, dislikes, allergies }, r = personalise(df, p).amounts
        const all: Amounts[] = [r, personalise(r, p).amounts, powderToday(r, p, 0), powderToday(r, p, 2), ...(['stalled', 'fast', 'heavier', 'building'] as const).map((st) => stageRecipe(r, st, p).amounts)]
        for (const a of all) expect(milkIn(a), `${age} ${dislikes} ${Object.keys(a)}`).toBe(false)
      }
  })
  it('still has protein under 18, from tofu', () => {
    const r = personalise(df, { age: 15 })
    expect(r.amounts['silken-tofu']).toBeGreaterThan(200)
    expect(r.changed.join()).toMatch(/tofu instead of pea protein/i)
    for (const id of Object.keys(df)) expect(swapOptions(id, { age: 15 }).filter((x) => x.dairy), id).toEqual([])
  })
  it('gets another name when someone adds milk', () => {
    expect(honestFrom('dairy-free', { ...df, 'greek-yogurt': 100 })).toBe('mine')
    expect(honestFrom('dairy-free', df)).toBe('dairy-free')
    expect(honestFrom('budget', { 'whole-milk': 100 })).toBe('budget')
    expect(INGREDIENTS['soy-milk'].dairy).toBeUndefined()
  })
  it('a shake with milk keeps its usual swap', () => { expect(personalise({ 'whole-milk': 300, whey: 1 }, { age: 15 }).amounts['milk-powder']).toBeGreaterThan(0) })
})
