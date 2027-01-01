import { isVegan } from './diet'
import { INGREDIENTS, OWN, SHAKES, type Amounts, type Ingredient } from '../data/shakes'
import { allergensIn, avoids, avoidText, fromTags, hasAllergy, noMilk, picky, safeFor } from './allergens'
import { isPowderFood } from './powder'
import { AGES, oldEnough } from './rules'
import type { Profile } from './types'

export interface Macros { kcal: number; protein: number; carbs: number; fat: number; fiber: number; fruit: number }
const list = (a: Amounts): [Ingredient, number][] => Object.entries(a).flatMap(([id, n]) => (INGREDIENTS[id] && Number.isFinite(n) && n > 0 ? [[INGREDIENTS[id], n] as [Ingredient, number]] : []))
/** Totals, always worked out from the ingredients. */
export function totals(a: Amounts): Macros {
  const t = { kcal: 0, protein: 0, carbs: 0, fat: 0, fiber: 0, fruit: 0 }
  for (const [x, n] of list(a)) { t.kcal += x.kcal * n; t.protein += x.protein * n; t.carbs += x.carbs * n; t.fat += x.fat * n; t.fiber += (x.fiber ?? 0) * n; t.fruit += (x.fruit ?? 0) * n }
  return t
}

// ---- who can have what -----------------------------------------------------------------------
type Eater = Partial<Pick<Profile, 'dairyFree' | 'eats' | 'dislikes' | 'age' | 'appetite' | 'budget' | 'goal' | 'level' | 'teenPowder' | 'allergies' | 'allergyOther'>>
export const isMinor = (p: Eater): boolean => p.age !== undefined && p.age < 18
/** Plain protein powder: from 14 anyone can have it, under 14 a parent says it is OK first. */
export const needsParent = (p: Eater): boolean => isMinor(p) && p.age! < AGES.proteinPowder
/** Under 18, and they use protein powder. Only then our own shakes have it in them: food first. */
export const teenPowderOn = (p: Eater): boolean => isMinor(p) && p.teenPowder === true
export const powderOk = (p: Eater): boolean => !needsParent(p) || teenPowderOn(p)
/** Scoops a day: 2 from 14 to 17, 1 under 14 (Dan, December 23, 2026). Adults have no limit but the size of the glass. */
export const powderCap = (p: Eater): number => (!isMinor(p) ? Infinity : needsParent(p) ? 1 : 2)
/** The limit and why it is there, in plain words. */
export const capText = (p: Eater): string => `${needsParent(p) ? 'One scoop' : 'Two scoops'} a day is the most at your age, so most of your protein comes from food.`
export const isPowder = (x: Ingredient): boolean => x.powder === true
export const powderIn = (a: Amounts): number => list(a).reduce((n, [x, v]) => n + (isPowder(x) ? v : 0), 0)
/** Protein powder first, then milk, then the rest: the order to add, show and buy things in. */
const rank = (x: Ingredient) => (isPowder(x) ? 0 : x.group === 'base' ? 1 : 2)
export const byNeed = (x: Ingredient, y: Ingredient): number => rank(x) - rank(y)
export const inOrder = (a: Amounts): Amounts => Object.fromEntries(Object.entries(a).filter(([id]) => INGREDIENTS[id]).sort(([x], [y]) => byNeed(INGREDIENTS[x], INGREDIENTS[y])))
/** Milk in any form: ours, a scanned product with milk on its label, or something they typed. */
export const hasMilk = (x: Ingredient): boolean => !!x.dairy || allergensIn(x.name).includes('milk') || fromTags(x.has ?? []).includes('milk')
export const milkIn = (a: Amounts): boolean => list(a).some(([x]) => hasMilk(x))
/** The shake that promises there is no milk in it. With milk it gets another name, see `honestFrom`. */
export const MILKLESS = 'dairy-free'
export const honestFrom = (from: string, a: Amounts): string => (from === MILKLESS && milkIn(a) ? 'mine' : from)
/** The most of this ingredient this person can put in one glass. */
export const maxFor = (x: Ingredient, p: Eater): number => (isPowder(x) ? Math.min(x.max, powderCap(p)) : x.max)
const wordsOf = (dislikes = ''): string[] => dislikes.toLowerCase().split(/[,;\n]|\band\b/).map((x) => x.trim()).filter((x) => x.length > 2)
const stem = (w: string) => w.replace(/(ies)$/, 'y').replace(/(es|s)$/, '')
export const dislikesAny = (dislikes: string | undefined, words: string[]): boolean => wordsOf(dislikes).some((d) => words.some((w) => stem(w) === stem(d)))
/** A tub they scanned or typed as an ingredient of their own. Under 18 it goes in as the powder of our list, or its scoops would not count. */
const loosePowder = (x: Ingredient): boolean => !x.powder && x.id.startsWith(OWN) && isPowderFood({ name: x.name, cat: 'meal', off: true, portion: '', grams: 30, per: x.unit === 'g' ? { kcal: x.kcal * 100, protein: x.protein * 100, carbs: x.carbs * 100, fat: x.fat * 100 } : { kcal: 0, protein: 0, carbs: 0, fat: 0 } })
/** False when they cannot have it (an allergy, dairy, their age) or said they dislike it. */
export const canHave = (x: Ingredient, p: Eater): boolean => !(p.dairyFree && hasMilk(x)) && !(isMinor(p) && loosePowder(x)) && !(x.adult && (isPowder(x) ? !powderOk(p) : !oldEnough(p.age, 'creatine'))) && !dislikesAny(p.dislikes, x.words) && safeFor(x.name, p, x.has)
/** May we put it in a shake for them? Powder under 18 only once they use it. They can always add it themselves. */
export const weOffer = (x: Ingredient, p: Eater): boolean => canHave(x, p) && !(isPowder(x) && isMinor(p) && !teenPowderOn(p))

const snap = (x: Ingredient, n: number) => Math.min(x.max, Math.max(0, Math.round(n / x.step) * x.step))
export const setAmount = (a: Amounts, id: string, n: number): Amounts => { const x = INGREDIENTS[id]; return x && Number.isFinite(n) ? { ...a, [id]: snap(x, n) } : a }
/** The most someone can type. Sliders stop earlier; powder and creatine never go over their own limit. */
export const typedMax = (x: Ingredient, p: Eater): number => (x.adult ? maxFor(x, p) : x.max * 4)
/** Exactly what they typed, not the nearest slider step. */
export const setExact = (a: Amounts, id: string, n: number, p: Eater): Amounts => { const x = INGREDIENTS[id]; return x && Number.isFinite(n) ? { ...a, [id]: Math.min(typedMax(x, p), Math.max(0, Math.round(n * 1000) / 1000)) } : a }
/** A peanut allergy often comes with one to tree nuts, so nuts are the last thing we offer instead. */
const risky = (x: Ingredient, p: Eater): boolean => avoids(p).includes('peanut') && allergensIn(x.name).includes('treenut')
export function swapOptions(id: string, p: Eater): Ingredient[] {
  // a swap may need its own swap: whey to pea protein to tofu
  const out: Ingredient[] = [], seen = new Set([id]), queue = [...(INGREDIENTS[id]?.swaps ?? [])]
  while (queue.length) {
    const s = queue.shift()!
    if (seen.has(s.id)) continue
    seen.add(s.id)
    const x = INGREDIENTS[s.id]
    if (canHave(x, p)) out.push(x)
    queue.push(...(x.swaps ?? []))
  }
  return out.sort((x, y) => Number(risky(x, p)) - Number(risky(y, p)))
}
/** How much of `to` replaces one unit of `from`, following the swaps between them. */
function ratio(from: string, to: string, seen: string[] = []): number | undefined {
  for (const s of INGREDIENTS[from]?.swaps ?? []) {
    if (s.id === to) return s.per
    if (seen.includes(s.id)) continue
    const r = ratio(s.id, to, [...seen, from])
    if (r !== undefined) return s.per * r
  }
  return undefined
}
export function swapIngredient(a: Amounts, from: string, to: string): Amounts {
  const n = a[from] ?? 0, x = INGREDIENTS[to]
  if (!x || !n) return a
  const out: Amounts = {}
  for (const [id, v] of Object.entries(a)) {
    if (id !== from) out[id] = (out[id] ?? 0) + v
    else out[to] = (out[to] ?? 0) + Math.max(x.step, snap(x, n * (ratio(from, to) ?? 1)))
  }
  return { ...out, [to]: Math.min(x.max, out[to]) }
}
/** Powder for someone under 18 becomes dry milk powder, tofu without dairy, or hemp hearts without either. */
const youngSwap = (p: Eater) => { const all = [{ id: 'milk-powder', per: 35 }, { id: 'silken-tofu', per: 150 }, { id: 'hemp-hearts', per: 30 }]; return all.find((y) => canHave(INGREDIENTS[y.id], p)) ?? all[1] }
/** Under 18: never more powder in all than the scoops they have left today. The first powder keeps them. */
export function capPowder(a: Amounts, p: Eater, most = powderCap(p)): Amounts {
  if (powderIn(a) <= most) return a
  let left = Math.max(0, most)
  return Object.fromEntries(Object.entries(a).flatMap(([id, n]) => {
    const x = INGREDIENTS[id]
    if (!x || !isPowder(x)) return [[id, n]]
    const v = Math.min(n, left)
    left -= v
    return v > 0 ? [[id, v]] : []
  }))
}
/** The same shake with real food instead of the powder. */
export const withoutPowder = (a: Amounts, p: Eater): Amounts => (powderIn(a) > 0 ? personalise(a, { ...p, teenPowder: false }).amounts : a)
/** This shake after `had` scoops today: whole when it fits, less powder when some is left, and real food when none is. */
export const powderToday = (a: Amounts, p: Eater, had: number): Amounts => {
  const left = powderCap(p) - had
  return powderIn(a) <= left ? a : left > 0 ? capPowder(a, p, left) : withoutPowder(a, p)
}
/** The recipe with everything they cannot have or dislike swapped, or left out when nothing fits. */
export function personalise(a: Amounts, who: Eater): { amounts: Amounts; changed: string[] } {
  // a shake without milk never gets milk as a swap
  const p = milkIn(a) ? who : { ...who, dairyFree: true }
  let out = { ...a }
  const changed: string[] = []
  for (const [x, n] of list(a)) {
    if (weOffer(x, p)) continue
    if (x.adult && x.group === 'protein' && isMinor(p)) {
      const y = youngSwap(p), z = INGREDIENTS[y.id]
      delete out[x.id]
      if (canHave(z, p)) { out[y.id] = snap(z, (out[y.id] ?? 0) + n * y.per); changed.push(`${z.name} instead of ${x.name.toLowerCase()}`) } else changed.push(`No ${x.name.toLowerCase()}`)
      continue
    }
    const to = swapOptions(x.id, p).find((y) => weOffer(y, p))
    if (to) { out = swapIngredient(out, x.id, to.id); changed.push(`${to.name.split(',')[0]} instead of ${x.name.toLowerCase()}`) } else { delete out[x.id]; changed.push(`No ${x.name.toLowerCase()}`) }
  }
  if (powderIn(out) > powderCap(p)) changed.push(`${powderCap(p) === 1 ? 'One scoop' : 'Two scoops'} of powder, the most for a day at your age`)
  return { amounts: inOrder(capPowder(out, p)), changed }
}

// ---- which one first ---------------------------------------------------------------------------
export function recommend(p: Eater, week = 1, stage?: ShakeStage): { id: string; why: string } {
  const r = suggest(p, week, stage)
  return picky(p) && !safeFor(r.why.replace(/ and no dairy/, ''), p) ? { ...r, why: hasAllergy(p) ? `This one fits your goal, and we made it without ${avoidText(p)}.` : 'This one fits your goal and how you eat.' } : r
}
function suggest(p: Eater, week: number, stage?: ShakeStage): { id: string; why: string } {
  const plain = pick(p, week)
  if (p.goal === 'cut' || p.goal === 'same' || noMilk(p) || isMinor(p)) return plain
  if (stage === 'fast') return { id: 'lean', why: 'You gained faster than planned, so this one has plenty of protein and fewer calories.' }
  if (stage === 'heavier') return { ...plain, why: `${plain.why} You are heavier now, so it has extra protein. The Before bed shake is a good second one.` }
  return plain
}
function pick(p: Eater, week: number): { id: string; why: string } {
  if (isVegan(p)) return { id: 'dairy-free', why: 'You eat vegan, so this one is made with soy milk and plants only.' }
  if (noMilk(p)) return { id: 'dairy-free', why: 'You asked for dairy-free food, so this one has soy milk and no dairy.' }
  if (teenPowderOn(p)) return { id: 'starter', why: 'Protein powder and milk first, then a banana and peanut butter. ' + capText(p) }
  if (isMinor(p)) return { id: 'budget', why: 'Real food builds muscle, so your shake starts with milk, oats and peanut butter. No powder needed.' }
  if (p.goal === 'same') return { id: 'lean', why: 'High in protein for its calories, which is what builds muscle while your weight stays the same.' }
  if (p.goal === 'cut') return { id: 'lean', why: 'High in protein for its calories, which protects your muscle while you lose fat.' }
  if (p.appetite === 'small') return p.goal === 'hard' || p.goal === 'max' ? { id: 'full', why: 'You fill up fast and want to gain, so this packs a lot of calories into a small glass.' } : { id: 'starter', why: 'A small, easy shake for a small appetite.' }
  if (p.budget === 'low') return { id: 'budget', why: 'You picked a low food budget. Milk, oats and peanut butter are cheap calories, and no powder is needed.' }
  if (week <= 4 && (p.level === 'new' || p.level === 'beginner')) return { id: 'starter', why: 'Your first 4 weeks start simple: one easy shake a day. We build it up after that.' }
  if (p.goal === 'max') return { id: 'hard', why: 'Your Max bulk plan needs the most food, and this has the most calories and protein in one glass.' }
  if (p.goal === 'hard') return { id: 'hard', why: 'You find it hard to gain, so this adds a lot of calories and protein in one glass.' }
  return { id: 'lean', why: 'Plenty of protein with moderate calories, so you gain muscle without much fat.' }
}
// ---- stages, from the weekly weight check ------------------------------------------------------
export type ShakeStage = 'start' | 'building' | 'stalled' | 'fast' | 'heavier'
export const STAGE_LABEL: Record<ShakeStage, string> = { start: 'Starting out', building: 'Building', stalled: 'Stalled', fast: 'Too fast', heavier: 'Heavier' }
/** About 250 kcal, from cheap things that blend in. The first ones they can have. */
const BOOST: [string, number][] = [['peanut-butter', 1], ['oats', 25], ['olive-oil', 0.5], ['almond-butter', 1], ['sunflower-butter', 1], ['rice-cereal', 25], ['banana', 0.5]]
/** Change the recipe for the stage. Returns what changed in plain words. */
export function stageRecipe(a: Amounts, stage: ShakeStage | undefined, p: Eater): { amounts: Amounts; note?: string } {
  let out = { ...a }
  if (stage === 'stalled') {
    const start = totals(a).kcal, added: string[] = []
    for (const [id, n] of BOOST) {
      const x = INGREDIENTS[id]
      if (totals(out).kcal - start >= 215 || !canHave(x, p) || risky(x, p) || (out[id] ?? 0) + n > x.max) continue
      out[id] = (out[id] ?? 0) + n
      added.push(x.name.toLowerCase())
    }
    return added.length ? { amounts: out, note: `About ${Math.round((totals(out).kcal - start) / 10) * 10} kcal bigger, because your weight was flat` } : { amounts: a }
  }
  if (stage === 'fast') {
    out = Object.fromEntries(Object.entries(a).filter(([id]) => id !== 'honey' && id !== 'olive-oil'))
    return Object.keys(out).length < Object.keys(a).length ? { amounts: out, note: 'No honey or oil, because you gained fast' } : { amounts: a }
  }
  if (stage === 'heavier') {
    const id = (isMinor(p) ? undefined : Object.keys(a).find((k) => INGREDIENTS[k]?.adult && INGREDIENTS[k].group === 'protein')) ?? (milkIn(a) ? (isMinor(p) ? 'milk-powder' : 'whey') : isMinor(p) ? 'silken-tofu' : 'pea-protein'), x = INGREDIENTS[id]
    const n = x.unit === 'scoop' ? 0.5 : id === 'silken-tofu' ? 75 : 15
    if (!canHave(x, p) || (a[id] ?? 0) + n > x.max) return { amounts: a }
    return { amounts: { ...a, [id]: (a[id] ?? 0) + n }, note: `More ${x.name.toLowerCase()}, because you are heavier now` }
  }
  return { amounts: a }
}
/** All shakes, the recommended one first, then the ones that fit without changes. */
export function orderShakes(p: Eater, first: string) {
  const fits = (id: string) => list(SHAKES.find((s) => s.id === id)!.amounts).every(([x]) => weOffer(x, p))
  return [...SHAKES].sort((a, b) => Number(b.id === first) - Number(a.id === first) || Number(fits(b.id)) - Number(fits(a.id)))
}

// ---- fill my gap -------------------------------------------------------------------------------
export const GAP_WITHIN = 50
const ONE_GLASS = 1300
/** Scale a shake to the calories still missing. A big gap becomes 2 or 3 of the same shake. */
export interface Filled { amounts: Amounts; servings: number; kcal: number }
export function fillGap(a: Amounts, gap: number): Filled | undefined {
  const base = totals(a).kcal
  if (!(gap >= 100) || base <= 0) return undefined
  // a glass can hit the most an ingredient allows, so then it is one shake more
  for (let n = Math.max(1, Math.ceil(gap / ONE_GLASS)); n <= 6; n++) { const r = scaleTo(a, base, gap, n); if (Math.abs(r.kcal - gap) <= GAP_WITHIN) return r }
  return undefined
}
function scaleTo(a: Amounts, base: number, gap: number, servings: number): Filled {
  const want = gap / servings, near = GAP_WITHIN / servings
  let out: Amounts = Object.fromEntries(list(a).map(([x, n]) => [x.id, x.kcal ? snap(x, (n * want) / base) : n]))
  // the small steps close the rest of the gap
  for (let k = 0; k < 400; k++) {
    const miss = want - totals(out).kcal
    if (Math.abs(miss) <= Math.min(near, 15)) break
    let best: { a: Amounts; off: number } | undefined
    for (const [x] of list(a)) {
      if (!x.kcal) continue
      const next = setAmount(out, x.id, (out[x.id] ?? 0) + Math.sign(miss) * x.step)
      const off = Math.abs(want - totals(next).kcal)
      if (off < Math.abs(miss) - 1e-9 && (!best || off < best.off)) best = { a: next, off }
    }
    if (!best) break
    out = best.a
  }
  return { amounts: Object.fromEntries(Object.entries(out).filter(([, n]) => n > 0)), servings, kcal: totals(out).kcal * servings }
}
export const cleanAmounts = (v: unknown): Amounts =>
  Object.fromEntries(Object.entries(typeof v === 'object' && v !== null ? v : {}).filter(([id, n]) => INGREDIENTS[id] && typeof n === 'number' && Number.isFinite(n) && n > 0).map(([id, n]) => [id, Math.min(typedMax(INGREDIENTS[id], {}), n as number)]))
