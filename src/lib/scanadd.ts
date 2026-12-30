import type { Food } from '../data/foods'
import { INGREDIENTS, type Ingredient } from '../data/shakes'
import { blockedBy, listed } from './allergens'
import { exactFor, guessIngredient } from './exact'
import { sameAs } from './howmuch'
import { ASK_PARENT, fromFood, hasLiquor, warnFor } from './ownfood'
import { isPowderFood, isPowderName, scoopsOf } from './powder'
import { canHave, isMinor, isPowder, powderOk } from './shakes'
import type { Profile } from './types'

/** A scanned product on its way into a shake. `ours`: it is one of our ingredients, and the shake counts the numbers of their brand. */
export type ScanAdd = { no: string } | { ing: Ingredient; ours: boolean }
const PLANT = /\b(?:vegan|plant|pea|soy|hemp|rice|dairy[- ]free)\b/i
/** Which powder in our list a product of any brand counts as. The flavor in its name does not matter. */
const asPowder = (f: Food): string => { const id = guessIngredient(f); return id && isPowder(INGREDIENTS[id]) ? id : PLANT.test(f.name) ? 'pea-protein' : 'whey' }

export function scanToShake(f: Food, p: Partial<Profile>): ScanAdd {
  const bad = blockedBy(f.name, p, f.has)
  if (bad.length) return { no: `${f.name} may have ${listed(bad)}, so we left it out.` }
  if (f.cat === 'alcohol' || hasLiquor(f.name)) return { no: 'We leave alcohol out. It also slows muscle building after training.' }
  const why = warnFor(f.name, p)
  if (why) return { no: why }
  if (/\bcreatine\b/i.test(f.name) && !isPowderName(f.name)) return { ing: INGREDIENTS.creatine, ours: false }
  const young = isMinor(p), powder = isPowderName(f.name) || (young && isPowderFood(f))
  if (young && scoopsOf(f, f.grams) > 0 && !powderOk(p)) return { no: ASK_PARENT }
  if (young && !isPowderFood(f) && scoopsOf(f, f.grams) > 0) return { no: 'This is a protein shake already. Use "Log already made shake" on the Eat tab, so your scoops are counted right.' }
  const id = powder ? (young ? asPowder(f) : guessIngredient(f)) : sameAs(f), x = id ? INGREDIENTS[id] : undefined
  if (x && canHave(x, p) && exactFor(x.id, f)) return { ing: x, ours: true }
  // the limit of scoops a day only works for the powders in our list
  if (powder && young) return { no: 'Use the protein powder in our list, so your scoops are counted right.' }
  return { ing: fromFood(f), ours: false }
}
