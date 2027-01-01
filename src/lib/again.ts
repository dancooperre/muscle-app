import type { Food } from '../data/foods'
import type { Amounts } from '../data/shakes'
import { addEntry, logFood, type FavShake, remember, type FoodState } from './food'
import { byId, entryFor, powderPart, suits } from './foods'
import { withAmount } from './howmuch'
import { usualOf } from './myshakes'
import { foodPiece, piecesText } from './pieces'
import { recipeFood } from './recipe'
import { capPowder, personalise } from './shakes'
import { teenLook } from './teenscan'
import type { Profile, Units } from './types'

/** Log it once, then it is one tap for good: every food they logged before, the last one first. */
export function againFoods(f: FoodState, p: Profile): Food[] {
  const find = finder(f)
  return Object.keys(f.usual).reverse().flatMap((id) => { const x = find(id); return x && mayHave(x, p) ? [x] : [] })
}
/** Any food by its id: theirs first, then our list. */
export function finder(f: FoodState): (id: string) => Food | undefined {
  const own = new Map([...f.recipes.map(recipeFood), ...f.products].map((x) => [x.id, x]))
  return (id) => own.get(id) ?? byId.get(id)
}
export const mayHave = (x: Food, p: Profile): boolean => suits(x, p) && !(p.age < 18 && teenLook(x, p).stop)
/** What goes in a shake with a name today: what they usually put in, without what they can not have. */
export const shakeToday = (x: FavShake, p: Profile): Amounts => capPowder(personalise(usualOf(x), p).amounts, p)
/** Put a food on the day. Under 18 only the words are kept, with no numbers. */
export function eatFood(f: FoodState, date: string, food: Food, grams: number, p: Pick<Profile, 'age'>, units: Units, /** they picked pieces: half a brownie */ byPiece = false): FoodState {
  if (p.age >= 18) return logFood(f, date, entryFor(food, grams))
  const x = foodPiece(food), n = grams / x.grams
  return remember(addEntry(f, date, { name: byPiece || food.noSize ? `${food.name.slice(0, 40)}, ${piecesText(n, x.one)}` : withAmount(food, grams, f.measures[food.id], units), kind: 'food', kcal: 0, protein: 0, ...powderPart(food, grams), piece: { of: food.name, one: x.one, n, kcal: 0, protein: 0 } }), food.id, grams)
}
