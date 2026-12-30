import type { Food } from '../data/foods'
import { ALLERGENS, blockedBy, fromTags, listed, safeFor } from './allergens'
import { ASK_PARENT, hasLiquor, warnFor } from './ownfood'
import { isPowderFood, scoopsOf } from './powder'
import { capText, powderOk } from './shakes'
import type { Profile } from './types'

/**
 * What a scan says to people under 18 (Dan, December 23, 2026: scanning is for everyone). Allergens and plain words only:
 * no calories, no score, no good or bad foods and nothing about losing weight.
 */
export interface TeenLook { /** an allergy, not for their age, or not for anyone: say why, and never offer to add it */ stop?: string; good: string[]; text: string }

export function teenLook(f: Food, p: Partial<Profile>): TeenLook {
  const mine = blockedBy(f.name, p, f.has)
  const stop = mine.length ? `It may have ${listed(mine)}, and you told us to leave that out.` : f.cat === 'alcohol' || hasLiquor(f.name) ? 'This one has alcohol, so it is not for you.' : warnFor(f.name, p) ?? (!powderOk(p) && scoopsOf(f, f.grams) > 0 ? (isPowderFood(f) ? ASK_PARENT : `This one has a lot of protein. ${ASK_PARENT}`) : undefined)
  if (stop) return { stop, good: [], text: '' }
  const one = f.grams / 100, kcal = f.per.kcal * one, protein = f.per.protein * one, share = f.per.kcal ? (f.per.protein * 4) / f.per.kcal : 0
  const sweet = f.cat === 'sweet' || (!f.whole && !!f.per.sugar && f.per.kcal > 0 && (f.per.sugar * 4) / f.per.kcal > 0.4 && share < 0.15)
  const good = [
    ...(protein >= 6 && share >= 0.12 ? ['protein'] : []),
    ...(!sweet && kcal >= 100 ? ['energy'] : []),
    ...(f.whole && ['fruit', 'veg', 'beans'].includes(f.cat) ? ['vitamins and fiber'] : (f.per.fiber ?? 0) * one >= 3 ? ['fiber'] : []),
  ]
  if (scoopsOf(f, f.grams) > 0) return { good, text: capText(p) }
  const text = good.includes('protein') ? 'Protein helps your muscles grow and recover after training.'
    : good.includes('energy') ? `It gives you energy to train and grow. Add ${safeFor('milk, yogurt, eggs, meat', p) ? 'milk, yogurt, eggs, meat or beans' : 'a protein food'} for the protein.`
      : good.length ? 'A good one to have next to your meals.' : 'Fine to enjoy. For training and growing, have a real meal or a snack with protein too.'
  return { good, text }
}
/** Every allergen the label names, also when they have no allergy: a friend might. */
export const labelAllergens = (f: Pick<Food, 'has'>): string[] => fromTags(f.has ?? []).map((x) => ALLERGENS[x].has)
