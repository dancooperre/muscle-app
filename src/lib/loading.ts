import type { Equipment, Units } from './types'
import { lbToKg } from './units'

export interface Loadout { units: Units; platesKg: number[]; dumbbellsKg: number[]; kettlebellsKg?: number[] }

const EPS = 1e-6
/** Saved weights can be a few grams off after rounding, so anything this close is the same weight. */
export const SAME_KG = 0.01
const r3 = (n: number) => Math.round(n * 1000) / 1000
/** Most gyms have a 20 kg bar (45 lb in the US). */
export const barKg = (u: Units) => (u === 'imperial' ? r3(lbToKg(45)) : 20)
/** Assume up to this many of each plate size on each side. */
export const MAX_PER_PLATE = 3
const MAX_TOTAL = 300

/** Every total weight the user can build: bar plus matching plates on both sides. Ascending. */
export function barbellLoadable(platesKg: number[], bar: number): number[] {
  const plates = [...new Set(platesKg)].filter((p) => p > 0).sort((a, b) => a - b)
  let sides = new Set<number>([0])
  for (const p of plates) {
    const next = new Set<number>()
    for (const s of sides) for (let n = 0; n <= MAX_PER_PLATE; n++) next.add(r3(s + n * p))
    sides = next
  }
  return [...sides].map((s) => r3(bar + 2 * s)).filter((w) => w <= MAX_TOTAL).sort((a, b) => a - b)
}

/** Plates to put on each side (largest first) for a loadable total, or null if it can not be built. */
export function platesPerSide(total: number, platesKg: number[], bar: number): number[] | null {
  const side = r3((total - bar) / 2)
  if (side < -EPS) return null
  const plates = [...new Set(platesKg)].filter((p) => p > 0).sort((a, b) => b - a)
  const go = (rest: number, i: number): number[] | null => {
    if (Math.abs(rest) < EPS) return []
    if (i >= plates.length || rest < -EPS) return null
    for (let n = Math.min(MAX_PER_PLATE, Math.floor(rest / plates[i] + EPS)); n >= 0; n--) {
      const tail = go(r3(rest - n * plates[i]), i + 1)
      if (tail) return [...Array<number>(n).fill(plates[i]), ...tail]
    }
    return null
  }
  return go(side, 0)
}

/** Machines and cables move in stack steps: 5 kg, or 10 lb in the US. */
export const machineStep = (u: Units) => (u === 'imperial' ? r3(lbToKg(10)) : 5)
/** Extra load for bodyweight moves (backpack, plate): 2.5 kg, or 5 lb. */
export const bodyweightStep = (u: Units) => (u === 'imperial' ? r3(lbToKg(5)) : 2.5)

export function loadableFor(eq: Equipment, l: Loadout): number[] {
  switch (eq) {
    case 'barbell': return barbellLoadable(l.platesKg, barKg(l.units))
    case 'dumbbells': return [...new Set(l.dumbbellsKg)].sort((a, b) => a - b)
    case 'kettlebells': return [...new Set(l.kettlebellsKg ?? [])].sort((a, b) => a - b)
    case 'bands': return [0] // bands do not have a weight: progress with reps, then a stronger band
    case 'machines':
    case 'cables': { const s = machineStep(l.units); return Array.from({ length: 50 }, (_, i) => r3((i + 1) * s)) }
    default: { const s = bodyweightStep(l.units); return Array.from({ length: 21 }, (_, i) => r3(i * s)) }
  }
}

/** Closest loadable weight; a tie goes to the lighter one. Empty list returns the target. */
export function nearest(list: number[], target: number): number {
  if (list.length === 0) return target
  let best = list[0]
  for (const w of list) if (Math.abs(w - target) < Math.abs(best - target) - EPS) best = w
  return best
}
/** The smallest loadable weight above w, or undefined when w is the heaviest. */
export const nextAbove = (list: number[], w: number): number | undefined => list.find((x) => x > w + SAME_KG)
export const nextBelow = (list: number[], w: number): number | undefined => [...list].reverse().find((x) => x < w - SAME_KG)
/** A weight saved earlier, on what they own today: the same if they can load it, otherwise the next one down. */
export const stillLoads = (list: number[], w: number): number => (!list.length || isLoadable(list, w) ? w : nextBelow(list, w) ?? nearest(list, w))
export const isLoadable = (list: number[], w: number) => list.some((x) => Math.abs(x - w) < 0.01)

/** What to show instead of "0 kg" for moves with no added weight: bodyweight, or a band. */
export const noLoadLabel = (eq: Equipment, kg: number): string | undefined =>
  kg !== 0 ? undefined : eq === 'bands' ? 'band' : eq === 'bodyweight' || eq === 'pullup' ? 'bodyweight' : undefined
