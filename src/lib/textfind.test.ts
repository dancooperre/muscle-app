import { describe, expect, it } from 'vitest'
import { along, boxAround, findBoxes, inLines, letters, runs, type Box } from './textfind'

const deg = (a: number) => (a * 180) / Math.PI
/** A map with slanted bars on it, the way the first network marks lines of text. */
function map(w: number, h: number, bars: Box[]) {
  const m = new Float32Array(w * h)
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) for (const b of bars) {
    const c = Math.cos(b.a), s = Math.sin(b.a), u = (x - b.x) * c + (y - b.y) * s, v = -(x - b.x) * s + (y - b.y) * c
    if (Math.abs(u) <= b.hw && Math.abs(v) <= b.hh) m[y * w + x] = 0.9
  }
  return m
}
describe('finding text on a photo', () => {
  it('puts a slanted box around each line, a bit wider than the marks', () => {
    const bars: Box[] = [{ x: 100, y: 40, hw: 70, hh: 5, a: 0.15 }, { x: 100, y: 90, hw: 50, hh: 5, a: 0.15 }], boxes = findBoxes(map(200, 130, bars), 200, 130).sort((a, b) => a.y - b.y)
    expect(boxes).toHaveLength(2)
    boxes.forEach((b, k) => { expect(b.x).toBeCloseTo(100, -1); expect(Math.abs(b.y - bars[k].y)).toBeLessThan(1.5); expect(Math.abs(b.a - 0.15)).toBeLessThan(0.04); expect(b.hh).toBeGreaterThan(10); expect(b.hh).toBeLessThan(16) })
    expect(findBoxes(new Float32Array(200 * 130).fill(0.1), 200, 130)).toEqual([])
  })
  it('finds nothing in specks', () => { const m = new Float32Array(900); m[31] = 1; m[32] = 1; expect(findBoxes(m, 30, 30)).toEqual([]) })
  it('knows how the text runs, also on a photo taken sideways', () => {
    const turned = (a: number): Box[] => [{ x: 0, y: 0, hw: 80, hh: 8, a }, { x: 0, y: 30, hw: 60, hh: 8, a }, { x: 0, y: 60, hw: 9, hh: 8, a: 0.3 }]
    expect(deg(runs(turned(0.1)))).toBeCloseTo(deg(0.1), 0); expect(Math.abs(deg(runs(turned(Math.PI / 2))))).toBeCloseTo(90, 0)
    expect(runs([])).toBe(0)
    // a short word that is taller than wide still reads along the page, and an upside-down page turns every box
    const b = along({ x: 0, y: 0, hw: 10, hh: 6, a: Math.PI / 2 }, 0); expect([b.hw, b.hh]).toEqual([6, 10]); expect(Math.cos(b.a)).toBeGreaterThan(0.99)
    expect(Math.cos(along({ x: 0, y: 0, hw: 50, hh: 6, a: 0.05 }, Math.PI).a)).toBeLessThan(-0.99)
  })
  it('puts the number next to its name, also when the photo is crooked', () => {
    const a = 0.1, at = (u: number, v: number, w: number, text: string) => ({ box: { x: u * Math.cos(a) - v * Math.sin(a), y: u * Math.sin(a) + v * Math.cos(a), hw: w, hh: 10, a }, text, sure: 1 })
    const l = inLines([at(300, 51, 20, '7g'), at(60, 50, 60, 'Total Fat'), at(300, 82, 20, '24g'), at(60, 80, 60, 'Protein')], a)
    expect(l.map((x) => x.map((p) => p.text).join(' '))).toEqual(['Total Fat 7g', 'Protein 24g'])
  })
  it('turns the steps of the network into letters', () => {
    const pick = [0, 1, 1, 0, 1, 2, 2, 0], out = pick.flatMap((k) => [0, 1, 2].map((x) => (x === k ? 0.8 : 0.1)))
    expect(letters(out, 8, 3, ['a', 'b'])).toEqual({ text: 'aab', sure: expect.closeTo(0.8) })
  })
  it('works for one single point', () => expect(boxAround([{ x: 3, y: 4 }])).toMatchObject({ x: 3, y: 4, hw: 0, hh: 0 }))
})
