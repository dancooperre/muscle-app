import type { Units } from './types'
import { readWeight } from './units'

export type WeightKind = 'platesKg' | 'dumbbellsKg' | 'kettlebellsKg'
/** Heaviest single item we accept, in kg: a plate, a dumbbell or a kettlebell. */
export const MAX_ITEM_KG: Record<WeightKind, number> = { platesKg: 50, dumbbellsKg: 100, kettlebellsKg: 100 }
const SAME = 0.01

const r3 = (n: number) => Math.round(n * 1000) / 1000

/** Read what the user typed ("12.5", "12,5") in their units and return kg, or an error message. */
export function parseCustomWeight(text: string, units: Units, kind: WeightKind): { kg: number } | { error: string } {
  const t = text.trim().replace(',', '.')
  if (t === '' || !/^\d*\.?\d+$/.test(t)) return { error: 'Type a number, like 12.5.' }
  const v = Number(t)
  if (!(v > 0)) return { error: 'The weight must be more than 0.' }
  const kg = r3(readWeight(v, units))
  if (kg > MAX_ITEM_KG[kind]) return { error: 'That looks too heavy. Check the number.' }
  return { kg }
}

/** Add a weight to the owned list (sorted, no duplicates). Returns the same list if it is already there. */
export function addWeight(list: number[], kg: number): number[] {
  return list.some((x) => Math.abs(x - kg) < SAME) ? list : [...list, kg].sort((a, b) => a - b)
}
