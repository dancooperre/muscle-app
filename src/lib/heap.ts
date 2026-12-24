// The heap along the bottom of the screen during a holiday look: snow, leaves or petals fall, pile up slowly, and stop (Dan, December 24, 2026).
// Plain sums, so they can be tested. src/components/Pile.tsx draws it.

/** One height for every STEP px of the screen. */
export const STEP = 6
export interface Heap { w: number; top: number; cols: number[]; limit: number[] }

/** How high it may get at each place: a soft wave between 45% and 100% of `top`, so it looks like it blew there. */
export function newHeap(w: number, top: number): Heap {
  const n = Math.ceil(w / STEP) + 1
  const limit = Array.from({ length: n }, (_, i) => { const x = i / Math.max(1, n - 1); return top * (0.72 + 0.17 * Math.sin(x * 9 + 1) + 0.11 * Math.sin(x * 23)) })
  return { w, top, cols: limit.map(() => 0), limit }
}
const sum = (a: number[]) => a.reduce((n, x) => n + x, 0)
/** 0 = nothing yet, 1 = as high as it gets. */
export const fullness = (h: Heap): number => sum(h.cols) / sum(h.limit)
export const heightAt = (h: Heap, x: number): number => h.cols[Math.max(0, Math.min(h.cols.length - 1, Math.round(x / STEP)))]
/** Something lands at x and fills `share` of the whole heap. It rolls to the lowest place near it. Returns where it came to rest. */
export function land(h: Heap, x: number, share: number): number {
  const at = Math.max(0, Math.min(h.cols.length - 1, Math.round(x / STEP)))
  const room = (i: number) => h.limit[i] - h.cols[i]
  let best = at
  for (let d = 1; d <= 5; d++) for (const i of [at - d, at + d]) if (i >= 0 && i < h.cols.length && room(i) > room(best) + d * 0.4) best = i
  const wide = 4, shape = Array.from({ length: wide * 2 + 1 }, (_, k) => 1 - Math.abs(k - wide) / (wide + 1)), each = (sum(h.limit) * share) / sum(shape)
  shape.forEach((s, k) => { const i = best + k - wide; if (i >= 0 && i < h.cols.length) h.cols[i] = Math.min(h.limit[i], h.cols[i] + s * each) })
  return best * STEP
}
export const fill = (h: Heap): void => { h.cols = [...h.limit] }
