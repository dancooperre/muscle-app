import { describe, expect, it } from 'vitest'
import { STEP, fill, fullness, heightAt, land, newHeap } from './heap'

describe('the heap at the bottom', () => {
  it('grows slowly, never over its top, and gets full', () => {
    const h = newHeap(390, 40)
    let n = 0
    while (fullness(h) < 0.97 && n < 2000) { land(h, (n * 137) % 390, 1 / 300); n++ }
    expect(n).toBeGreaterThan(250); expect(n).toBeLessThan(700)
    h.cols.forEach((c, i) => { expect(c).toBeLessThanOrEqual(h.limit[i]); expect(c).toBeLessThanOrEqual(40) })
  })
  it('rolls off a high place', () => {
    const h = newHeap(390, 40)
    for (let i = 0; i < 40; i++) land(h, 200, 1 / 100)
    expect(heightAt(h, 200 + 7 * STEP)).toBeGreaterThan(0)
    expect(heightAt(h, 380)).toBe(0)
  })
  it('can be full right away, for people who want less motion', () => { const h = newHeap(320, 30); fill(h); expect(fullness(h)).toBe(1); expect(heightAt(h, 9999)).toBeGreaterThan(0) })
})
