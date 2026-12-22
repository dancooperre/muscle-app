import { describe, expect, it } from 'vitest'
import { EXERCISES } from './exercises'
import { AREAS, NEEDS, SPORTS } from './sports'

describe('sports', () => {
  it('every sport and position is complete', () => {
    const ids = SPORTS.map((s) => s.id)
    expect(new Set(ids).size).toBe(ids.length)
    const patterns = new Set(EXERCISES.map((e) => e.pattern))
    for (const s of SPORTS) {
      expect(new Set(s.positions.map((p) => p.id)).size, s.id).toBe(s.positions.length)
      expect(s.positions.length).toBeGreaterThan(0)
      for (const p of s.positions) {
        const n = Object.entries(p.needs)
        expect(n.some(([, v]) => v === 3), `${s.id} ${p.id}`).toBe(true)
        for (const [k] of n) expect(NEEDS).toHaveProperty(k)
        expect(p.protect.length).toBeGreaterThan(1)
        for (const a of p.protect) expect(AREAS).toHaveProperty(a)
        expect(p.work.length).toBeGreaterThan(2)
        for (const w of p.work) expect(patterns.has(w)).toBe(true)
        for (const c of Object.values(p.common ?? {})) { expect(c.kg[0]).toBeLessThan(c.kg[1]); expect(c.from.length).toBeGreaterThan(0) }
        if (s.classes) expect(p.common).toBeUndefined()
      }
    }
  })
})
