import type { Food } from '../data/foods'

/**
 * Protein powder of any brand (Dan, December 30, 2026: "there are a lot of protein powder companies like whey protein,
 * ghost, etc"). The scoops a day under 18 count every powder, wherever it is logged: in a shake, scanned, typed, in a meal
 * or on another food. The numbers of the label decide first, so a brand nobody heard of counts too. The list of brands is
 * only for names without numbers, and for labels that do not say "protein".
 */
const POWDER = /\b(?:whey|casein|protein (?:powder|isolate|concentrate|blend)|pea protein|soy protein|hemp protein|mass gainer|weight gainer|gainer)\b/i
const BRAND = /\b(?:ghost|optimum nutrition|gold standard|dymatize|iso ?-?100|isopure|muscle ?tech|nitro ?-?tech|muscle ?milk|my ?protein|orgain|vega|garden of life|body ?fortress|bsn|syntha ?-?6|cellucor|rule (?:one|1)|transparent labs|ryse|six star|naked (?:whey|pea)|ascent|premier protein|bulk supplements|bare performance|1st phorm|legion|kaged|quest|levels|promix|momentous|equip|huel|ka'?chava)\b/i
/** Typed without a label: "vegan protein", "2 scoops of protein". */
const TYPED = /\b(?:vegan|plant|plant[- ]based|rice|egg white|milk|beef) protein\b|\bscoops? (?:of )?(?:\w+ ){0,2}protein\b|^\W*(?:\d+ )?protein(?: scoops?)?\W*$/i
/** Not a powder, whatever brand is on it. */
const SOLID = /\b(?:bars?|chips?|crisps|puffs|crackers|cookies?|brownies?|pancakes?|waffles?|bread|bagels?|pasta|cereal|granola|yogh?urt|pudding|ice cream|jerky|biltong|peppers?)\b/i
/** Things people have with a lot of protein that are not a powder. */
const DENSE_FOOD = /\b(?:chips|crisps|puffs|crackers|bars?|jerky|biltong|rinds|meat|beef|chicken|turkey|pork|fish|cod|tuna|salmon|shrimp|ham|bacon|sausage|cheese|parmesan|gluten|seitan|yeast|spirulina|chlorella|gelatine?|collagen|tvp|chunks|mince|tofu|tempeh|beans?|nuts?|seeds?|flour)\b/i
const OTHER = /\b(?:energy|hydration|pre ?-?workout|aminos?|bcaas?|eaas?|creatine|greens|burner)\b/i
const DRINK = /\b(?:shakes?|drinks?|beverage|bottle|ready[- ]to[- ]drink|rtd)\b/i

/** Grams of protein in one scoop, when the label does not say how much a scoop is. */
const SCOOP = 24
/** From this much protein a drink is a protein shake. */
const PROTEIN_SHAKE = 15

/** The words alone say it is a powder. */
export const isPowderName = (name: string): boolean => POWDER.test(name)
/** Something they typed, with no numbers to look at. */
export const saysPowder = (text: string): boolean => (POWDER.test(text) || TYPED.test(text) || (BRAND.test(text) && !OTHER.test(text))) && !SOLID.test(text)

type Known = Pick<Food, 'name' | 'cat' | 'per' | 'grams' | 'portion'> & Partial<Food>
const isDrink = (f: Known): boolean => (f.cat === 'drink' || !!f.milky || DRINK.test(f.name)) && f.per.protein < 20
/** A tub of protein powder, from any brand. */
export function isPowderFood(f: Known): boolean {
  if (f.plants !== undefined || f.cat === 'alcohol') return false
  if (f.noKcal || !(f.per.protein > 0)) return saysPowder(f.name) && !DRINK.test(f.name)
  const dense = f.per.protein >= 40 && f.per.protein * 4 >= f.per.kcal * 0.45
  // the name says powder, so numbers that are off (a volunteer typed them) do not hide it
  if (!dense) return !isDrink(f) && (f.per.protein >= 15 ? POWDER.test(f.name) : /\bprotein (?:powder|isolate|concentrate|blend)\b/i.test(f.name)) && !SOLID.test(f.name)
  if (POWDER.test(f.name) || BRAND.test(f.name)) return !/\b(?:bars?|jerky)\b/i.test(f.name)
  if (DENSE_FOOD.test(f.name)) return false
  // a label with this much protein that nobody would call food: only for what they scanned or typed in
  return /\bprotein\b|\bisolate\b/i.test(f.name) || (!!(f.off || f.code) && f.per.protein >= 55 && !['fish', 'protein', 'beans', 'nuts', 'veg', 'snack'].includes(f.cat))
}
/** A protein shake that comes ready to drink. Milk is not one. */
const isShake = (f: Known): boolean => isDrink(f) && (/\b(?:protein|whey|casein|isolate|shakes?|nutrition)\b/i.test(f.name) || BRAND.test(f.name)) && (!/\bmilk\b/i.test(f.name) || DRINK.test(f.name) || BRAND.test(f.name) || POWDER.test(f.name))

/** A ready-made drink, counted in scoops by its protein. */
export function scoopsIn(f: Pick<Food, 'per'>, grams: number): number {
  const g = (f.per.protein * grams) / 100
  return g < PROTEIN_SHAKE ? 0 : Math.max(1, Math.round(g / SCOOP))
}
/** Scoops of protein powder in this much of a food. 0 for everything that is not powder. */
export function scoopsOf(f: Known, grams: number): number {
  if (!(grams > 0) || !(f.grams > 0)) return 0
  if (f.scoops) return (f.scoops * grams) / f.grams // a recipe with powder in it
  if (!isPowderFood(f)) return isShake(f) ? scoopsIn(f, grams) : f.noKcal && DRINK.test(f.name) && saysPowder(f.name) ? grams / f.grams : 0
  if (f.noKcal || f.per.protein < 15) return grams / f.grams // no numbers to trust: a portion is a scoop
  // "2 scoops (62 g)" says what a scoop is, unless it is a giant one
  const m = /^(\d+(?:\.\d+)?)\s*scoops?\b/i.exec(f.portion), one = m && Number(m[1]) > 0 ? f.grams / Number(m[1]) : undefined
  if (one && (one * f.per.protein) / 100 <= 30) return Math.max(0.25, Math.round((grams / one) * 4) / 4)
  return Math.max(0.5, Math.round(((f.per.protein * grams) / 100 / SCOOP) * 2) / 2)
}
