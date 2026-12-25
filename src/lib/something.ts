import type { Food } from '../data/foods'
import { searchFoods } from './foods'
import { foodPiece } from './pieces'
import { matchFood } from './recipe'
import type { Profile } from './types'

/**
 * "Add something else" (Dan, December 24, 2026): a snack or dessert that is not on our list. They type what it is, and can
 * use the food it looks like as an estimate, or type the numbers. It is saved with their foods, so next time it is one tap.
 */
export const ONES = ['piece', 'slice', 'cookie', 'brownie', 'bar', 'scoop', 'cup', 'bowl', 'handful', 'package'] as const
/** Words of something sweet. */
export const SWEET = /cake|cookie|brownie|pie\b|ice cream|candy|chocolate|donut|doughnut|pudding|cobbler|fudge|pastry|tart|sundae|gelato|sorbet|caramel|cinnamon roll|s'?mores?|cheesecake|macaron|truffle|crisp\b|crumble/i
/** What one of these is usually called. */
export function guessOne(name: string): string {
  const t = name.toLowerCase()
  return /cookie|macaron|biscuit/.test(t) ? 'cookie' : /brownie/.test(t) ? 'brownie' : /cupcake|muffin|mug cake/.test(t) ? 'piece' : /cake|\bpie\b|pizza|bread|loaf|quiche|tart/.test(t) ? 'slice' : /\bbars?\b/.test(t) ? 'bar'
    : /ice cream|gelato|sorbet/.test(t) ? 'scoop' : /pudding|soup|cereal|salad|oatmeal|cobbler|crumble/.test(t) ? 'bowl' : /yogurt|smoothie/.test(t) ? 'cup' : /chips|nuts|popcorn|pretzels|crackers|trail/.test(t) ? 'handful' : 'piece'
}
export interface Like { food: Food; kcal: number; protein: number; one: string }
/** The food on our list it looks like, with the numbers of one. Only an estimate, and they decide if it is used. */
export function looksLike(name: string, p: Pick<Profile, 'age'>): Like | undefined {
  const f = searchFoods(name, p, [], 1)[0] ?? matchFood(name.toLowerCase())
  if (!f || f.cat === 'alcohol' || f.name === 'Spices and dried herbs') return undefined
  const x = foodPiece(f)
  return { food: f, one: x.one, kcal: Math.round((f.per.kcal * x.grams) / 100), protein: Math.round((f.per.protein * x.grams) / 100) }
}
/** What is wrong with the numbers for one, in plain words. */
export const badNumbers = (kcal?: number, protein?: number): string | undefined =>
  kcal !== undefined && !(kcal >= 0 && kcal <= 5000) ? 'Type the calories for one, up to 5,000.' : protein !== undefined && !(protein >= 0 && protein <= 300) ? 'Type the protein for one in grams.' : kcal !== undefined && protein !== undefined && protein * 4 > kcal + 40 ? 'That is more protein than fits in those calories. Check both numbers.' : undefined
/** Their own snack as a food. Without calories it says so and counts nothing. */
export function somethingFood(name: string, one: string, kcal: number | undefined, protein: number | undefined, sweet: boolean): Food {
  // the grams stand in for one piece and are never shown: big enough to keep the numbers of 100 g possible
  const k = kcal ?? 0, pr = protein ?? 0, grams = Math.max(100, Math.ceil(k / 8), Math.ceil(pr * 1.2))
  return { id: `o${name.trim().toLowerCase().replace(/[^\p{L}\p{N}]+/gu, '-').slice(0, 50)}`, name: name.trim().slice(0, 80), cat: sweet || SWEET.test(name) ? 'sweet' : 'snack', portion: `1 ${one}`, grams, per: { kcal: (k / grams) * 100, protein: (pr / grams) * 100, carbs: 0, fat: 0 }, noSize: true, ...(kcal === undefined ? { noKcal: true as const } : {}) }
}
