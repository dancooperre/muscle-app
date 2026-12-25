import { describe, expect, it } from 'vitest'
import { AT_HOME, BUYABLE, BUYING, BUY_SOURCES } from '../data/buying'
import { ALL_GEAR, type GearId } from '../data/gear'
import { atHome, guideFor, helpsMost, inUnits, lacks, opens, planLacks } from './buying'

describe('what to buy', () => {
  it('every piece of equipment has advice, or says what does the same at home', () => {
    for (const g of ALL_GEAR) if (g !== 'ankle-weights') expect(BUYING[g] || AT_HOME[g]?.length, g).toBeTruthy()
    for (const [g, list] of Object.entries(AT_HOME)) { expect(BUYING[g as GearId], g).toBeUndefined(); for (const x of list!) expect(BUYING[x], `${g}: ${x}`).toBeTruthy() }
  })
  it('names a source and a reason for everything, and never a brand or a shop', () => {
    const used = new Set<string>()
    for (const g of BUYABLE) {
      const b = BUYING[g]!, all = [...b.look, b.best, b.cheaper, b.avoid, b.avoidWhy].join(' ')
      expect(b.look.length, g).toBeGreaterThan(1); expect(b.avoidWhy.length, g).toBeGreaterThan(15); expect(b.sources.length, g).toBeGreaterThan(0)
      b.sources.forEach((s) => used.add(s))
      expect(all, g).not.toMatch(/amazon|walmart|bowflex|rogue|titan|cap barbell|rep fitness|https?:/i)
    }
    expect([...used].sort()).toEqual(Object.keys(BUY_SOURCES).sort())
    for (const s of Object.values(BUY_SOURCES)) expect(s.url).not.toMatch(/tag=|ref=|aff/)
  })
  it('uses the units they picked', () => {
    expect(inUnits('Rated for {lb:600}, {in:12-16} high', 'imperial')).toBe('Rated for 600 lb, 12 to 16 inches high')
    expect(inUnits('Rated for {lb:600}, {in:12-16} high', 'metric')).toBe('Rated for 272 kg, 30 to 41 cm high')
    for (const g of BUYABLE) for (const u of ['metric', 'imperial'] as const) { const b = BUYING[g]!; for (const t of [...b.look, b.best, b.cheaper, b.avoid, b.avoidWhy]) expect(inUnits(t, u)).not.toMatch(/[{}]/) }
  })
  it('knows what an exercise and a plan are waiting for', () => {
    expect(lacks('bench-press', ['barbell'])).toEqual(['flat-bench']); expect(lacks('push-up', [])).toEqual([])
    expect(planLacks(['bench-press', 'deadlift', 'back-squat', 'deadlift'], [])[0]).toEqual({ gear: 'barbell', exIds: ['bench-press', 'deadlift', 'back-squat'] })
  })
  it('puts what helps most first, and never what they have', () => {
    const top = helpsMost([]); expect(top).toHaveLength(3); expect(top).toContain('dumbbells'); expect(helpsMost(['dumbbells'])).not.toContain('dumbbells')
    expect(opens('dumbbells', [])).toBeGreaterThan(20); expect(opens('dumbbells', ['dumbbells'])).toBe(0)
  })
  it('no vest for people under 18', () => { expect(guideFor('vest', true)).toBeUndefined(); expect(guideFor('vest', false)).toBeTruthy(); expect(atHome('leg-press')[0]).toBe('dumbbells') })
})
