import type { Goal } from '../lib/types'
import redone from './redone.json'

/** The recipe library. The file is made by tools/recipes.py and loaded only when a food screen needs it. */
export type Item = [what: string, qty: number, unit: string, grams: number]
interface Dish {
  id: string; name: string
  /** one serving, as written */
  kcal: number; protein: number
  steps: string[]
  /** dairy, wheat, egg, soy, fish, sesame, shellfish, peanut, treenut */
  contains: string[]
  items?: Item[]
  /** the oldest recipes have their ingredients as plain lines */
  lines?: string[]
  /** what we swapped for this person, in words. Never in the file */
  swapped?: string[]
  /** there is a picture in public/meals */
  pic?: true
}
export interface Swap { ok: boolean; swaps: string[] }
export interface Meal extends Dish {
  cuisine: string; snack: boolean; /** a side dish, never a whole meal */ side?: true; /** also on the dessert list */ dessert?: true; /** grams of added sugar in a serving, for our own desserts */ added?: number; serves: number; mins: number; cost: number
  diet?: { dairy: Swap; veg: Swap; vegan: Swap }
  /** calories and protein of the bigger and the lighter version */
  modes?: Record<'gain' | 'lean' | 'cut', [kcal: number, protein: number]>
  fits?: ('gain' | 'lean' | 'cut')[]
}
export interface LibShake extends Dish {
  ages: string[]; goal: 'growing' | 'gain' | 'lean' | 'cut'; note: string
  creatine: boolean; powder: boolean; caffeine: boolean
  dairyFree: string[]; vegan: string[]
}
export interface Library { meals: Meal[]; shakes: LibShake[] }

let ready: Library | undefined
export const libraryNow = (): Library | undefined => ready
export const loadLibrary = async (): Promise<Library> => (ready ??= (await import('./library.json')).default as unknown as Library)
/** Phones keep a picture for good. One that was replaced has a number in redone.json (tools/recipes.py does that), so they get the new one. */
export const picOf = (d: Pick<Dish, 'id' | 'pic'>): string | undefined => {
  const v = (redone as Record<string, number>)[d.id]
  return d.pic ? `${import.meta.env.BASE_URL}meals/${d.id}.webp${v ? `?v=${v}` : ''}` : undefined
}
export const modeOf = (goal?: Goal): 'gain' | 'lean' | 'cut' => (goal === 'hard' || goal === 'max' ? 'gain' : goal === 'cut' ? 'cut' : 'lean')
