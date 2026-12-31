import { describe, expect, it } from 'vitest'
import { EXERCISES } from './exercises'
import { AREAS, NEEDS, SPORTS, SPORT_GROUPS } from './sports'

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
  it('has a place in the list for every sport, never by boys or girls, and at least one position to pick', () => {
    for (const s of SPORTS) {
      expect(SPORT_GROUPS, s.id).toHaveProperty(s.group)
      if (!s.old) expect(s.positions.some((x) => !x.old), s.id).toBe(true)
      const now = s.positions.filter((x) => !x.old && s.id !== 'other'); expect([0, now.length], `${s.id}: all positions have a heading or none`).toContain(now.filter((x) => x.group).length)
    }
    for (const w of [...Object.values(SPORT_GROUPS), ...SPORTS.map((s) => s.label), ...SPORTS.flatMap((s) => s.positions.flatMap((x) => [x.label, x.job]))]) expect(w).not.toMatch(/\b(boys?|girls?|m[ae]n|wom[ae]n|ladies|male|female)\b/i)
  })
  it('no word belongs to two sports, and what people type finds the right one', () => {
    const words = SPORTS.filter((s) => !s.old).flatMap((s) => [...new Set([s.label.toLowerCase(), ...(s.also ?? [])])])
    expect(words.filter((w, i) => words.indexOf(w) !== i)).toEqual([])
    for (const w of words) expect(w).toBe(w.toLowerCase())
  })
  it('a position that is like another one points at a real one', () => {
    for (const s of SPORTS) for (const x of s.positions) if (x.like) expect(['db', 'dl', 'lb', 'ol', 'te', 'k'].includes(x.like) || s.positions.some((y) => y.id === x.like), `${s.id} ${x.id}`).toBe(true)
  })
})
