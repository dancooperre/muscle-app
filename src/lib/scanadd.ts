import type { Food } from '../data/foods'
import { INGREDIENTS, type Ingredient } from '../data/shakes'
import { blockedBy, listed } from './allergens'
import { exactFor, guessIngredient } from './exact'
import { sameAs } from './howmuch'
import { fromFood, hasLiquor, warnFor } from './ownfood'
import { canHave, isMinor } from './shakes'
import type { Profile } from './types'

/** A scanned product on its way into a shake. `ours`: it is one of our ingredients, and the shake counts the numbers of their brand. */
export type ScanAdd = { no: string } | { ing: Ingredient; ours: boolean }
const POWDER = /\b(?:whey|casein|protein (?:powder|isolate|concentrate|blend)|(?:pea|soy|hemp) protein|(?:mass |weight )?gainer)\b/i

export function scanToShake(f: Food, p: Partial<Profile>): ScanAdd {
  const bad = blockedBy(f.name, p, f.has)
  if (bad.length) return { no: `${f.name} may have ${listed(bad)}, so we left it out.` }
  if (f.cat === 'alcohol' || hasLiquor(f.name)) return { no: 'We leave alcohol out. It also slows muscle building after training.' }
  const why = warnFor(f.name, p)
  if (why) return { no: why }
  if (/\bcreatine\b/i.test(f.name) && !POWDER.test(f.name)) return { ing: INGREDIENTS.creatine, ours: false }
  const powder = POWDER.test(f.name), id = powder ? guessIngredient(f) : sameAs(f), x = id ? INGREDIENTS[id] : undefined
  if (x && canHave(x, p) && exactFor(x.id, f)) return { ing: x, ours: true }
  // the limit of scoops a day only works for the powders in our list
  if (powder && isMinor(p)) return { no: 'Use the protein powder in our list, so your scoops are counted right.' }
  return { ing: fromFood(f), ours: false }
}
