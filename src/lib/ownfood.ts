import type { Food } from '../data/foods'
import { INGREDIENTS, INGREDIENT_LIST, OWN, type Amounts, type Ingredient } from '../data/shakes'
import { hasDairy, isLiquid, produceIn, searchFoods, stemWord, words } from './foods'
import { blockedBy, listed, safeFor } from './allergens'
import { readNumber } from './measure'
import { AGES, isStopped, oldEnough } from './rules'
import { servingOf } from './serving'
import { canHave, isMinor, powderOk, setAmount } from './shakes'
import type { Profile } from './types'

/**
 * "Other" in the shake builder: people type what they put in. It is matched on the phone with our own food list, checked
 * for safety and age, and the app says how it helps. Nothing is sent anywhere.
 */
export const MAX_OWN = 40

// ---- things that are never added, or not at every age ------------------------------------------------------
const DANGER = /\b(?:sarms?|ostarine|ligandrol|rad ?140|steroids?|anavar|dianabol|trenbolone|clenbuterol|dnp|ephedr\w+|dmaa)\b/i
const ALCOHOL = /\b(?:alcohol|beer|wine|vodka|rum|whisk(?:e)?y|tequila|gin|baileys|liqueur|bourbon|brandy|kahlua)\b/i
const RAW_EGG = /\b(?:raw )?eggs?\b/i
const CAFFEINE = /\b(?:caffeine|coffee|espresso|matcha|green tea|energy drink|red ?bull|monster|guarana|yerba)\b/i
const POWDER = /\b(?:whey|casein|protein (?:powder|isolate|concentrate|blend)|pea protein|soy protein|hemp protein|mass gainer|weight gainer|gainer)\b/i
const GAINER = /\bgainer\b/i
/** Under 14 only. Why it is here: src/data/rules.json, `proteinPowder`. */
export const ASK_PARENT = `Under ${AGES.proteinPowder}, ask a parent first. When they say yes, turn protein powder on under Eat.`
const SUPPLEMENT = /\b(?:creatine|pre ?-?workout|c4|bcaas?|eaas?|amino acids?|glutamine|beta ?-?alanine|hmb|citrulline|arginine|carnitine|collagen|ashwagandha|maca|tribulus|zma|test(?:osterone)? ?booster|fat burner|greens powder|nitric oxide)\b/i

export type Verdict =
  | { kind: 'have'; ing: Ingredient }
  | { kind: 'no'; why: string }
  | { kind: 'found'; foods: Food[] }
  | { kind: 'new'; name: string; note?: string }

/** Supplements, caffeine and dangerous things in a sentence they typed. Undefined when it is fine for their age. */
export function warnAbout(text: string, p: Partial<Profile>): string | undefined {
  if (DANGER.test(text)) return 'Please do not use this. It can seriously harm your health.'
  if ((!oldEnough(p.age, 'creatine') && SUPPLEMENT.test(text)) || (!oldEnough(p.age, 'caffeine') && CAFFEINE.test(text))) return `Leave out supplements and caffeine until you are ${Math.max(AGES.creatine, AGES.caffeine)}. Food, training and sleep do the job.`
  return undefined
}

export const isPowderName = (name: string): boolean => POWDER.test(name)
/** Drinks and food with alcohol in it. Root beer, vinegar and beer batter are not. */
export const hasLiquor = (name: string): boolean => ALCOHOL.test(name.replace(/\b(?:(?:root|ginger|birch) beer|(?:non-?alcoholic|alcohol[- ]free) \w+|beer[- ]batter\w*|\w* ?wine vinegar|rum raisin)\b/gi, ''))
/** Why a product on the shelf is not for them, or undefined. The same rules as for the shake builder. */
export function warnFor(name: string, p: Partial<Profile>): string | undefined {
  if (DANGER.test(name)) return 'Please do not use this. It can seriously harm your health.'
  if (isStopped(name)) return 'We stopped using this one, because of a new law, a recall or new health advice.'
  if (POWDER.test(name) && !powderOk(p)) return ASK_PARENT
  if (GAINER.test(name) && isMinor(p)) return 'A mass gainer is much more than one plain scoop. Use a plain protein powder, or real food.'
  return warnAbout(name.replace(/\bdecaf\w*(?: \w+)?/gi, ''), p)
}

const tidy = (t: string) => t.replace(/\s+/g, ' ').trim().slice(0, 40)
/** Is this one of our own ingredients under another name? Every word has to fit, so "peanut" is not peanut butter. */
function ours(name: string): Ingredient | undefined {
  const w = words(name).map(stemWord).join(' ')
  return INGREDIENT_LIST.find((x) => words(x.name.replace(/\(.*\)|,.*$/g, '')).map(stemWord).join(' ') === w) ?? INGREDIENT_LIST.find((x) => x.words.some((y) => words(y).map(stemWord).join(' ') === w))
}

/** What to do with something they typed. */
export function judge(text: string, p: Partial<Profile>, products: Food[] = []): Verdict | undefined {
  const name = tidy(text), young = isMinor(p), same = safeFor('Milk, yogurt and peanut butter', p) ? 'Milk, yogurt and peanut butter do the same job.' : 'Normal food does the same job.'
  if (name.length < 2) return undefined
  if (DANGER.test(name)) return { kind: 'no', why: 'We can not add this. It can seriously harm your health, and it is not food.' }
  if (isStopped(name)) return { kind: 'no', why: 'We stopped using this one, because of a new law, a recall or new health advice.' }
  if (ALCOHOL.test(name) && !(p.age !== undefined && p.age >= AGES.alcohol)) return { kind: 'no', why: 'We leave alcohol out. It also slows muscle building after training.' }
  if (RAW_EGG.test(name) && !/pasteuri[sz]ed|carton|powder/i.test(name)) return { kind: 'no', why: 'Raw egg in a shake can make you sick. Eat your eggs cooked, or type "pasteurized egg whites" from a carton.' }
  if (POWDER.test(name) && !powderOk(p)) return { kind: 'no', why: `${ASK_PARENT} ${same}` }
  if (young && POWDER.test(name)) { const x = ours(name) ?? INGREDIENTS.whey; if (canHave(x, p)) return { kind: 'have', ing: x }; return { kind: 'no', why: 'Use the protein powder in our list, so your scoops are counted right.' } }
  if ((!oldEnough(p.age, 'creatine') && SUPPLEMENT.test(name)) || (!oldEnough(p.age, 'caffeine') && CAFFEINE.test(name))) return { kind: 'no', why: 'This one is for older people, so we did not add it. You grow and build muscle well on food, training and sleep.' }
  const own = ours(name)
  const bad = own ? blockedBy(own.name, p, own.has) : []
  if (own && bad.length) return { kind: 'no', why: `${own.name} may have ${listed(bad)}, so we left it out.` }
  if (own) return canHave(own, p) ? { kind: 'have', ing: own } : { kind: 'no', why: `${own.name} does not fit your answers about food. You can change those in Settings.` }
  const foods = searchFoods(name, p, products, 5).filter((f) => f.per.kcal !== undefined)
  if (foods.length) return { kind: 'found', foods }
  return { kind: 'new', name: name[0].toUpperCase() + name.slice(1), ...(CAFFEINE.test(name) || SUPPLEMENT.test(name) ? { note: 'Follow the amount on the label, and ask a doctor first if you take medicine.' } : {}) }
}

// ---- making it an ingredient --------------------------------------------------------------------------------
const idFor = (name: string) => `${OWN}${words(name).join('-').slice(0, 40) || 'extra'}`
const r = (n: number) => Math.round(n * 1e5) / 1e5
/** From a food we know: counted per gram, starting at a usual portion. */
export function fromFood(f: Food): Ingredient {
  const cups = /^([\d/ ]+) (cup|tbsp|tsp)s?\b/.exec(f.portion), one = /^1 (?:small|medium|large|whole|piece|fruit)\b/.test(f.portion)
  const vol = cups ? (readNumber(cups[1]) ?? 0) * { cup: 236.588, tbsp: 14.7868, tsp: 4.92892 }[cups[2] as 'cup' | 'tbsp' | 'tsp'] : 0
  const step = f.grams >= 80 ? 25 : f.grams >= 20 ? 5 : 1, name = f.name.replace(/, (?:raw|plain|dry|dried)$/, '')
  return {
    id: idFor(name), name: name.slice(0, 40), unit: isLiquid(f) ? 'ml' : 'g', kcal: r(f.per.kcal / 100), protein: r(f.per.protein / 100), carbs: r(f.per.carbs / 100), fat: r(f.per.fat / 100),
    ...(f.per.fiber ? { fiber: r(f.per.fiber / 100) } : {}), step, max: Math.max(step * 4, Math.ceil((f.grams * 4) / step) * step), start: Math.max(step, Math.round(Math.min(f.grams, 200) / step) * step),
    ...(isLiquid(f) ? { dens: 1 } : vol ? { dens: r(f.grams / vol) } : {}), ...(one ? { each: f.grams } : {}), ...(servingOf(f) ? { serve: servingOf(f) } : {}),
    ...(f.has?.length ? { has: f.has } : {}),
    group: 'energy', words: [name.toLowerCase(), ...words(name).filter((w) => w.length > 2)], ...(hasDairy(f) ? { dairy: true } : {}), ...(produceIn(f, 100) ? { fruit: r(produceIn(f, 100) / 100) } : {}),
  }
}
/** From their own words. Numbers from the label are optional, and nothing is guessed. */
export function fromLabel(name: string, n: { kcal?: number; protein?: number } = {}): Ingredient {
  const ok = (v: number | undefined, max: number) => (v !== undefined && Number.isFinite(v) && v >= 0 && v <= max ? v : undefined)
  const kcal = ok(n.kcal, 1500), protein = ok(n.protein, 150)
  const milky = /milk|yogh?urt|cheese|cream|kefir|whey|casein/i.test(name) && !/\b(?:soy|almond|oat|coconut|rice|cashew|hemp|vegan|dairy.free|plant|\w*nut)\b/i.test(name)
  return { id: idFor(name), name: tidy(name), unit: 'piece', kcal: kcal ?? 0, protein: protein ?? 0, carbs: 0, fat: 0, step: 0.5, max: 4, start: 1, group: 'flavour', words: [name.toLowerCase()], ...(milky ? { dairy: true } : {}), ...(kcal === undefined ? { uncounted: true } : {}) }
}

// ---- how it helps --------------------------------------------------------------------------------------------
const KNOWN: [RegExp, boolean, string][] = [
  [/collagen/i, false, 'Collagen counts for less than whey or milk when you build muscle. Keep your normal protein too.'],
  [/cinnamon|vanilla|ginger|turmeric|nutmeg|mint|extract|\bspice/i, true, 'Adds flavor for almost no calories, which makes a shake easier to finish.'],
  [CAFFEINE, false, 'Caffeine can help before training, but it can also hurt your sleep. Keep it to the morning.'],
  [/ice\b|water/i, true, 'Makes it colder or thinner. It does not change the numbers.'],
  [/greens powder/i, false, 'Real fruit and vegetables do more, and cost less.'],
  [SUPPLEMENT, false, 'Most supplements add little when you already eat enough protein.'],
]
export interface Help { good: boolean; text: string }
/** One plain line about what it does for this person's goal, worked out from its numbers. */
export function howItHelps(x: Ingredient, goal?: Profile['goal']): Help {
  const lean = goal === 'cut' || goal === 'same'
  if (x.uncounted || x.kcal === 0) { const k = KNOWN.find(([re]) => re.test(x.name)); return k ? { good: k[1], text: k[2] } : { good: false, text: 'We do not know its numbers, so it is on your list but not counted.' } }
  const p = (x.protein * 4) / x.kcal, fiber = ((x.fiber ?? 0) / x.kcal) * 100, fat = (x.fat * 9) / x.kcal, dense = x.unit === 'g' && x.kcal >= 2.5
  if (p >= 0.3) return { good: true, text: 'Good pick. It adds a lot of protein, which is what builds muscle.' }
  if (x.fruit) return { good: true, text: 'Good pick. It counts toward your fruit and vegetables, and adds vitamins and fiber.' }
  if (fiber >= 5) return { good: true, text: 'Good pick. It adds fiber, which is good for your stomach and keeps you full longer.' }
  if (fat >= 0.6 && x.unit === 'g') return lean ? { good: false, text: 'It adds a lot of energy in a small amount. Go easy on it with your goal.' } : { good: true, text: 'Good pick. It adds a lot of energy in a small amount, which helps you gain.' }
  if (p >= 0.18) return { good: true, text: 'Good pick. It adds some protein and energy together.' }
  if (dense) return lean ? { good: false, text: 'Mostly energy and little protein. A small amount is fine.' } : { good: false, text: 'It adds energy, but little protein. Oats or a banana give you more.' }
  return { good: false, text: 'It is fine for taste, but it does not add much for muscle.' }
}

/** The things they asked for in every shake go into the ones we suggest too. */
export function withUsual(a: Amounts, mine: readonly Ingredient[], p: Partial<Profile>): Amounts {
  return mine.filter((x) => x.usual && INGREDIENTS[x.id] && a[x.id] === undefined && canHave(x, p)).reduce((b, x) => setAmount(b, x.id, x.start ?? x.step), a)
}

// ---- saved data ------------------------------------------------------------------------------------------------
const num = (v: unknown, max: number): number | undefined => (typeof v === 'number' && Number.isFinite(v) && v >= 0 && v <= max ? v : undefined)
export function cleanIngredient(x: Record<string, unknown>): Ingredient | undefined {
  const { id, name, unit } = x, kcal = num(x.kcal, 1500), protein = num(x.protein, 150), carbs = num(x.carbs, 400), fat = num(x.fat, 200), step = num(x.step, 100), max = num(x.max, 5000), start = num(x.start, 5000)
  if (typeof id !== 'string' || !id.startsWith(OWN) || typeof name !== 'string' || !name.trim() || !['g', 'ml', 'piece'].includes(unit as string)) return undefined
  if (kcal === undefined || protein === undefined || carbs === undefined || fat === undefined || !step || !max || max < step) return undefined
  return {
    id: id.slice(0, 60), name: name.slice(0, 40), unit: unit as Ingredient['unit'], kcal, protein, carbs, fat, step, max, start: start || step, group: x.group === 'flavour' ? 'flavour' : 'energy',
    words: Array.isArray(x.words) ? x.words.filter((w): w is string => typeof w === 'string').slice(0, 10).map((w) => w.slice(0, 40)) : [name.toLowerCase()],
    ...(num(x.dens, 5) ? { dens: x.dens as number } : {}), ...(num(x.each, 3000) ? { each: x.each as number } : {}), ...(num(x.serve, 3000) ? { serve: x.serve as number } : {}),
    ...(num(x.fiber, 100) ? { fiber: x.fiber as number } : {}), ...(num(x.fruit, 10) ? { fruit: x.fruit as number } : {}), ...(x.dairy === true ? { dairy: true } : {}), ...(x.uncounted === true ? { uncounted: true } : {}), ...(x.usual === true ? { usual: true } : {}), ...(Array.isArray(x.has) ? { has: x.has.filter((w): w is string => typeof w === 'string').slice(0, 40).map((w) => w.slice(0, 40)) } : {}),
  }
}
