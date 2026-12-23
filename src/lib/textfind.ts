/**
 * Where the text is on a photo, and in what order to read it. The first network marks every spot that looks like text; here
 * the marks become slanted boxes, and boxes on the same height become one line. Plain maths, so it can be tested.
 */
export interface Pt { x: number; y: number }
/** A slanted box: its middle, half its size, and the way it runs. */
export interface Box extends Pt { hw: number; hh: number; /** angle of the long side in radians, from -90 to 90 degrees */ a: number }

const MARK = 0.3, SURE = 0.5, GROW = 1.6, SMALL = 3

/** The corners around all points, going round once. */
function hull(p: Pt[]): Pt[] {
  if (p.length < 3) return p
  const s = [...p].sort((a, b) => a.x - b.x || a.y - b.y), cross = (o: Pt, a: Pt, b: Pt) => (a.x - o.x) * (b.y - o.y) - (a.y - o.y) * (b.x - o.x)
  const half = (l: Pt[]) => { const h: Pt[] = []; for (const q of l) { while (h.length > 1 && cross(h[h.length - 2], h[h.length - 1], q) <= 0) h.pop(); h.push(q) } h.pop(); return h }
  return [...half(s), ...half(s.reverse())]
}
/** The smallest slanted box around the points. */
export function boxAround(points: Pt[]): Box {
  const h = hull(points)
  let best: { area: number; box: Box } | undefined
  for (let k = 0; k < Math.max(1, h.length); k++) {
    const p = h[k], q = h[(k + 1) % h.length], t = Math.atan2(q.y - p.y, q.x - p.x), c = Math.cos(t), s = Math.sin(t)
    let x0 = Infinity, x1 = -Infinity, y0 = Infinity, y1 = -Infinity
    for (const o of h) { const u = o.x * c + o.y * s, v = -o.x * s + o.y * c; x0 = Math.min(x0, u); x1 = Math.max(x1, u); y0 = Math.min(y0, v); y1 = Math.max(y1, v) }
    const w = x1 - x0, d = y1 - y0, u = (x0 + x1) / 2, v = (y0 + y1) / 2, long = w >= d
    if (!best || w * d < best.area) best = { area: w * d, box: { x: u * c - v * s, y: u * s + v * c, hw: (long ? w : d) / 2, hh: (long ? d : w) / 2, a: flat(long ? t : t + Math.PI / 2) } }
  }
  return best!.box
}
/** The same line, as an angle between -90 and 90 degrees. */
const flat = (t: number): number => { let a = t % Math.PI; if (a > Math.PI / 2) a -= Math.PI; if (a <= -Math.PI / 2) a += Math.PI; return a }

/** Boxes from the map of the first network: a number from 0 to 1 for every dot. */
export function findBoxes(map: ArrayLike<number>, w: number, h: number): Box[] {
  const seen = new Uint8Array(w * h), out: Box[] = [], todo: number[] = []
  for (let start = 0; start < seen.length; start++) {
    if (seen[start] || !(map[start] > MARK)) continue
    seen[start] = 1; todo.push(start)
    let sum = 0, n = 0
    const edge: Pt[] = []
    while (todo.length) {
      const i = todo.pop()!, x = i % w, y = (i - x) / w
      sum += map[i]; n++
      let rim = x === 0 || y === 0 || x === w - 1 || y === h - 1
      for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) {
        const a = x + dx, b = y + dy, j = b * w + a
        if (a < 0 || b < 0 || a >= w || b >= h) continue
        if (!(map[j] > MARK)) rim = true
        else if (!seen[j]) { seen[j] = 1; todo.push(j) }
      }
      if (rim) edge.push({ x, y })
    }
    if (n < SMALL * SMALL || sum / n < SURE) continue
    const b = boxAround(edge)
    b.hw += 0.5; b.hh += 0.5
    if (b.hh * 2 < SMALL) continue
    // the marks are thinner than the letters, so the box grows by its own size
    const more = (4 * b.hw * b.hh * GROW) / (4 * (b.hw + b.hh))
    out.push({ ...b, hw: b.hw + more, hh: b.hh + more })
  }
  return out
}

/** The way most of the text runs, so a photo taken sideways reads too. Long lines count most. Upside down is not known yet. */
export function runs(boxes: Box[]): number {
  let c = 0, s = 0
  // doubled, because a line has no front or back
  for (const b of boxes) { const k = b.hw > b.hh * 1.8 ? b.hw - b.hh : 0; c += k * Math.cos(2 * b.a); s += k * Math.sin(2 * b.a) }
  return c === 0 && s === 0 ? 0 : flat(Math.atan2(s, c) / 2)
}
/** The box as it has to be cut out when the page runs this way: short words can be taller than wide. */
export function along(b: Box, page: number): Box {
  const off = Math.abs(flat(b.a - page)), side = off > Math.PI / 4, a = side ? b.a + Math.PI / 2 : b.a
  // the right way up is the one closest to the page
  return { ...b, a: Math.cos(a - page) < 0 ? a + Math.PI : a, ...(side ? { hw: b.hh, hh: b.hw } : {}) }
}

export interface Piece { box: Box; text: string; sure: number }
/** Everything that was read, top to bottom, with what stands on one line next to each other. */
export function inLines(pieces: Piece[], page: number): Piece[][] {
  const c = Math.cos(page), s = Math.sin(page), at = (p: Piece) => ({ p, u: p.box.x * c + p.box.y * s - p.box.hw, v: -p.box.x * s + p.box.y * c, h: p.box.hh * 2 })
  const lines: { l: ReturnType<typeof at>[]; v: number; h: number }[] = []
  for (const q of pieces.map(at).sort((a, b) => a.v - b.v)) {
    const l = lines.findLast((x) => Math.abs(x.v - q.v) < 0.35 * Math.min(x.h, q.h))
    if (!l) { lines.push({ l: [q], v: q.v, h: q.h }); continue }
    l.l.push(q); l.v = l.l.reduce((n, x) => n + x.v, 0) / l.l.length; l.h = Math.max(l.h, q.h)
  }
  return lines.sort((a, b) => a.v - b.v).map((x) => x.l.sort((a, b) => a.u - b.u).map((q) => q.p))
}

/** The letters from the second network: the best one for every step, repeats and gaps taken out. */
export function letters(out: ArrayLike<number>, steps: number, many: number, chars: readonly string[]): { text: string; sure: number } {
  let text = '', last = 0, sum = 0, n = 0
  for (let t = 0; t < steps; t++) {
    let best = 0, top = -Infinity
    for (let k = 0; k < many; k++) { const v = out[t * many + k]; if (v > top) { top = v; best = k } }
    if (best && best !== last) { text += chars[best - 1] ?? ''; sum += top; n++ }
    last = best
  }
  return { text, sure: n ? sum / n : 0 }
}
