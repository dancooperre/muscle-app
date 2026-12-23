import type { AmountUnit } from '../lib/units'

/** Shake ingredients. Every number is per one unit (1 ml, 1 g, 1 tbsp, 1 scoop, 1 piece), so totals are always calculated. */
export interface Ingredient {
  id: string
  name: string
  unit: AmountUnit
  kcal: number; protein: number; carbs: number; fat: number; fiber?: number
  /** one move of the slider, and where it ends */
  step: number; max: number
  dairy?: boolean
  /** protein powder or creatine: 18 and older only */
  adult?: boolean
  /** plain protein powder: the most scoops a day for ages 14 to 17, once they turned it on. Never on creatine. */
  teenMax?: number
  /** grams in 1 ml, so it can be measured in cups and spoons. Left out when we do not know. */
  dens?: number
  /** grams in one piece or scoop */
  each?: number
  /** grams in one serving on the label of theirs. Only known after a scan or a picture. */
  serve?: number
  /** servings of fruit or vegetables in one unit */
  fruit?: number
  /** what can take its place, best first, and how much of it replaces one unit */
  swaps?: { id: string; per: number }[]
  /** words people type when they dislike it */
  words: string[]
  group: 'base' | 'protein' | 'energy' | 'flavour'
  /** allergens the label names, on scanned things */
  has?: string[]
  /** the product they really use, when its label numbers took the place of ours */
  product?: string
  // only on ingredients people typed in themselves
  /** how much to start with */
  start?: number
  /** the numbers are not known, so it adds nothing to the totals */
  uncounted?: boolean
  /** they want it in every shake we suggest */
  usual?: boolean
}
const i = (id: string, name: string, unit: AmountUnit, n: [kcal: number, protein: number, carbs: number, fat: number, fiber?: number], step: number, max: number, group: Ingredient['group'], words: string[], more: Partial<Ingredient> = {}): Ingredient =>
  ({ id, name, unit, kcal: n[0], protein: n[1], carbs: n[2], fat: n[3], ...(n[4] ? { fiber: n[4] } : {}), step, max, group, words, ...more })
const same = (...ids: string[]) => ids.map((id) => ({ id, per: 1 }))

const LIST: Ingredient[] = [
  i('whole-milk', 'Whole milk', 'ml', [0.63, 0.033, 0.049, 0.033], 25, 750, 'base', ['milk', 'dairy'], { dairy: true, swaps: same('soy-milk', 'oat-milk', 'rice-milk', 'semi-milk') }),
  i('semi-milk', 'Semi-skimmed milk (2%)', 'ml', [0.51, 0.034, 0.049, 0.02], 25, 750, 'base', ['milk', 'dairy'], { dairy: true, swaps: same('soy-milk', 'oat-milk', 'rice-milk', 'whole-milk') }),
  i('soy-milk', 'Soy milk', 'ml', [0.43, 0.035, 0.022, 0.018, 0.006], 25, 750, 'base', ['soy', 'soya'], { swaps: same('oat-milk', 'rice-milk') }),
  i('oat-milk', 'Oat milk', 'ml', [0.5, 0.012, 0.067, 0.021, 0.008], 25, 750, 'base', ['oat milk'], { swaps: same('soy-milk', 'rice-milk') }),
  i('rice-milk', 'Rice drink', 'ml', [0.47, 0.003, 0.092, 0.01, 0.003], 25, 750, 'base', ['rice milk', 'rice drink']),
  i('whey', 'Whey protein', 'scoop', [120, 24, 3, 1.5], 0.5, 4, 'protein', ['whey', 'protein powder'], { dairy: true, adult: true, teenMax: 1, swaps: same('pea-protein', 'casein') }),
  i('casein', 'Casein protein', 'scoop', [120, 24, 4, 1], 0.5, 4, 'protein', ['casein', 'protein powder'], { dairy: true, adult: true, teenMax: 1, swaps: same('pea-protein', 'whey') }),
  i('pea-protein', 'Pea protein', 'scoop', [120, 22, 2, 2.5, 1], 0.5, 4, 'protein', ['pea', 'protein powder'], { adult: true, teenMax: 1, swaps: [{ id: 'silken-tofu', per: 150 }] }),
  i('milk-powder', 'Dry milk powder', 'g', [3.6, 0.36, 0.52, 0.008], 5, 120, 'protein', ['milk powder', 'milk', 'dairy'], { dairy: true, swaps: [{ id: 'silken-tofu', per: 3 }] }),
  i('silken-tofu', 'Silken tofu', 'g', [0.55, 0.05, 0.025, 0.027, 0.002], 25, 450, 'protein', ['tofu', 'soy'], { swaps: [{ id: 'hemp-hearts', per: 0.2 }] }),
  i('hemp-hearts', 'Hemp hearts', 'g', [5.53, 0.316, 0.087, 0.488, 0.04], 5, 60, 'protein', ['hemp', 'hemp seeds', 'seeds']),
  i('greek-yogurt', 'Greek yogurt', 'g', [0.97, 0.09, 0.04, 0.05], 25, 400, 'protein', ['yogurt', 'yoghurt', 'dairy'], { dairy: true, swaps: same('soy-yogurt') }),
  i('soy-yogurt', 'Soy yogurt', 'g', [0.66, 0.04, 0.04, 0.026, 0.008], 25, 400, 'protein', ['soy yogurt', 'soy'], { swaps: [{ id: 'hemp-hearts', per: 0.2 }] }),
  i('oats', 'Ground oats', 'g', [3.79, 0.132, 0.677, 0.065, 0.101], 5, 150, 'energy', ['oat', 'oats', 'oatmeal', 'porridge'], { swaps: [{ id: 'rice-cereal', per: 1 }] }),
  i('rice-cereal', 'Cream of rice', 'g', [3.7, 0.063, 0.826, 0.005, 0.007], 5, 150, 'energy', ['rice']),
  i('peanut-butter', 'Peanut butter', 'tbsp', [95, 3.6, 3.5, 8.2, 0.8], 0.5, 6, 'energy', ['peanut', 'peanuts', 'peanut butter', 'nuts'], { swaps: same('almond-butter', 'sunflower-butter') }),
  i('almond-butter', 'Almond butter', 'tbsp', [98, 3.4, 3, 8.9, 1.6], 0.5, 6, 'energy', ['almond', 'almonds', 'nuts'], { swaps: same('sunflower-butter', 'peanut-butter') }),
  i('sunflower-butter', 'Sunflower seed butter', 'tbsp', [99, 2.8, 3.7, 8.8, 0.9], 0.5, 6, 'energy', ['sunflower', 'seeds']),
  i('olive-oil', 'Olive oil', 'tbsp', [119, 0, 0, 13.5], 0.5, 4, 'energy', ['olive', 'oil', 'olive oil'], { swaps: same('avocado-oil') }),
  i('avocado-oil', 'Avocado oil', 'tbsp', [124, 0, 0, 14], 0.5, 4, 'energy', ['avocado oil']),
  i('honey', 'Honey', 'tbsp', [64, 0.1, 17.3, 0], 0.5, 6, 'energy', ['honey'], { swaps: same('maple-syrup') }),
  i('maple-syrup', 'Maple syrup', 'tbsp', [52, 0, 13.4, 0], 0.5, 6, 'energy', ['maple', 'syrup']),
  i('banana', 'Banana', 'piece', [105, 1.3, 27, 0.4, 3.1], 0.5, 3, 'energy', ['banana', 'bananas'], { fruit: 1, swaps: [{ id: 'mango', per: 150 }, { id: 'berries', per: 150 }] }),
  i('mango', 'Mango, frozen', 'g', [0.6, 0.008, 0.15, 0.004, 0.016], 25, 300, 'energy', ['mango'], { fruit: 0.007 }),
  i('berries', 'Berries, frozen', 'g', [0.48, 0.007, 0.116, 0.004, 0.036], 25, 300, 'flavour', ['berry', 'berries', 'strawberry', 'strawberries', 'blueberries'], { fruit: 0.0125 }),
  i('spinach', 'Spinach', 'g', [0.23, 0.029, 0.036, 0.004, 0.022], 15, 180, 'flavour', ['spinach', 'greens', 'leafy greens', 'baby spinach'], { fruit: 0.0125 }),
  i('kale', 'Kale', 'g', [0.35, 0.029, 0.044, 0.015, 0.041], 15, 180, 'flavour', ['kale'], { fruit: 0.0125 }),
  i('cocoa', 'Cocoa powder', 'tbsp', [12, 1.1, 3.1, 0.7, 1.8], 0.5, 4, 'flavour', ['cocoa', 'chocolate']),
  i('creatine', 'Creatine', 'g', [0, 0, 0, 0], 5, 5, 'flavour', ['creatine'], { adult: true }),
]
/** Grams in one US cup (tablespoon for the butters, oils and syrups), from USDA FoodData Central, and in one piece or a usual scoop. */
const CUP = 236.588, TBSP = 14.7868
const WEIGHT: Record<string, { dens?: number; each?: number }> = {
  'whole-milk': { dens: 244 / CUP }, 'semi-milk': { dens: 244 / CUP }, 'soy-milk': { dens: 243 / CUP }, 'oat-milk': { dens: 240 / CUP }, 'rice-milk': { dens: 244 / CUP }, 'hemp-hearts': { dens: 160 / CUP },
  whey: { each: 30 }, casein: { each: 33 }, 'pea-protein': { each: 33 }, 'milk-powder': { dens: 120 / CUP }, 'silken-tofu': { dens: 248 / CUP },
  'greek-yogurt': { dens: 245 / CUP }, 'soy-yogurt': { dens: 245 / CUP }, oats: { dens: 104 / CUP }, 'rice-cereal': { dens: 173 / CUP },
  'peanut-butter': { dens: 16 / TBSP }, 'almond-butter': { dens: 16 / TBSP }, 'sunflower-butter': { dens: 16 / TBSP }, 'olive-oil': { dens: 13.5 / TBSP }, 'avocado-oil': { dens: 14 / TBSP },
  honey: { dens: 21 / TBSP }, 'maple-syrup': { dens: 20 / TBSP }, banana: { each: 118, dens: 150 / CUP }, mango: { dens: 165 / CUP }, berries: { dens: 150 / CUP },
  spinach: { dens: 30 / CUP }, kale: { dens: 21 / CUP }, cocoa: { dens: 5.4 / TBSP },
}
for (const x of LIST) Object.assign(x, WEIGHT[x.id])
export const INGREDIENTS: Record<string, Ingredient> = Object.fromEntries(LIST.map((x) => [x.id, x]))
export const INGREDIENT_LIST = LIST
/** Ids of things people typed in themselves start with this. They live in the saved data, never in our own list. */
export const OWN = 'mine:'
export function registerOwnIngredients(list: readonly Ingredient[]): void {
  for (const id of Object.keys(INGREDIENTS)) if (id.startsWith(OWN)) delete INGREDIENTS[id]
  for (const x of list) if (x.id.startsWith(OWN)) INGREDIENTS[x.id] = x
}

/** The numbers of the product they really use, for one unit of an ingredient. Saved with their data. */
export interface Exact { name: string; /** the scanned food it came from */ food: string; kcal: number; protein: number; carbs: number; fat: number; fiber: number; /** grams in one scoop of theirs */ each?: number; /** grams in one serving on the label */ serve?: number; has?: string[] }
/** Our own numbers, as they were before any product took their place. */
export const BASE: Readonly<Record<string, Ingredient>> = Object.fromEntries(LIST.map((x) => [x.id, { ...x }]))
export function registerExact(all: Readonly<Record<string, Exact>>): void {
  for (const x of LIST) {
    const b = BASE[x.id], e = all[x.id]
    for (const k of Object.keys(x)) if (!(k in b)) delete (x as unknown as Record<string, unknown>)[k]
    Object.assign(x, b)
    if (e) Object.assign(x, { kcal: e.kcal, protein: e.protein, carbs: e.carbs, fat: e.fat, fiber: e.fiber, product: e.name, ...(e.each ? { each: e.each } : {}), ...(e.serve ? { serve: e.serve } : {}), ...(e.has ? { has: e.has } : {}) })
  }
}

export type Amounts = Record<string, number>
export interface Shake { id: string; name: string; best: string; amounts: Amounts }
export const SHAKES: Shake[] = [
  { id: 'starter', name: 'Starter', best: 'Beginners, small appetite', amounts: { 'whole-milk': 300, whey: 1, banana: 1, 'peanut-butter': 1 } },
  { id: 'lean', name: 'Lean bulk', best: 'Gaining without much fat', amounts: { 'semi-milk': 300, whey: 1.5, oats: 40, 'greek-yogurt': 150, banana: 0.5 } },
  { id: 'hard', name: 'Hard gainer', best: 'Skinny build, struggles to gain', amounts: { 'whole-milk': 250, honey: 2, oats: 40, whey: 2, 'peanut-butter': 2, 'greek-yogurt': 150, 'olive-oil': 1, banana: 0.5 } },
  { id: 'full', name: "Can't eat more", best: 'Feels full fast', amounts: { 'whole-milk': 200, whey: 1, 'peanut-butter': 2, 'olive-oil': 2, honey: 2 } },
  { id: 'budget', name: 'Budget', best: 'No whey, low cost', amounts: { 'whole-milk': 500, oats: 80, 'peanut-butter': 2, banana: 1 } },
  { id: 'dairy-free', name: 'Dairy-free', best: 'Lactose intolerant or vegan', amounts: { 'soy-milk': 300, 'pea-protein': 2, oats: 40, 'almond-butter': 2, banana: 1 } },
  { id: 'bed', name: 'Before bed', best: 'Overnight protein', amounts: { 'whole-milk': 250, casein: 1, 'greek-yogurt': 200, 'peanut-butter': 1, cocoa: 1 } },
]
export const shakeById = (id: string): Shake | undefined => SHAKES.find((s) => s.id === id)
