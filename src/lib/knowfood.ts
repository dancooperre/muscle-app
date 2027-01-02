import { ALSO, FOODS, KNOWN_FOODS, type Food } from '../data/foods'
import { CALLED } from '../data/morefoods'
import { stemWord, words } from './foods'

/**
 * Which food is meant by a name (Dan, January 2, 2027: "whenever people type in things that are more unique ingredients,
 * you shouldn't change them to more simple ingredients"). A name fits whole or not at all: yum yum sauce is never barbecue sauce.
 */
/** Words that change nothing about which food it is. "Dried", "smoked", "pickled" and "fried" do, so they are not here. */
const PLAIN = new Set('a an the of some my our more fresh freshly chopped diced sliced minced grated shredded peeled crushed boneless skinless ripe large medium small big organic natural leftover frozen cooked raw uncooked plain whole homemade store bought lean extra thick thin cut cubed halved finely roughly thinly drained rinsed unsalted salted low sodium reduced free range cage farm wild caught grass fed bag bags box boxes jar jars bottle bottles can cans canned pack packs package packages bunch head heads container carton tub piece pieces slice slices'.split(' ').map(stemWord))
/** A kind of food, not a food: nobody can say which sauce "sauce" is. */
const KIND = new Set('sauce dressing paste powder dip spread seasoning syrup glaze marinade mix juice oil dough filling topping soup blend salad stew meat leaf leaves chip flour stock rub extract sweetener curry'.split(' ').map(stemWord))
const norm = (t: string) => words(t.replace(/\([^)]*\)/g, ' ').replace(/['’`]/g, '').replace(/&/g, ' and ').replace(/\bwithout\b.*$/i, '')).map(stemWord)
const key = (w: readonly string[]) => w.join(' ')
const loose = (w: readonly string[]) => w.filter((x) => !PLAIN.has(x) && !/^\d+$/.test(x))
const sorted = (w: readonly string[]) => [...new Set(w)].sort().join(' ')

interface Index { exact: Map<string, Food>; loose: Map<string, Food>; names: { f: Food; have: Set<string>; head: string; size: number }[]; vocab: Set<string> }
function index(foods: readonly Food[]): Index {
  const exact = new Map<string, Food>(), soft = new Map<string, Food>(), names: Index['names'] = [], vocab = new Set<string>()
  const add = (m: Map<string, Food>, k: string, f: Food) => { if (k && !m.has(k)) m.set(k, f) }
  for (const f of foods) add(exact, key(norm(f.name)), f)
  for (const f of foods) for (const a of (CALLED[f.name] ?? '').split(';')) add(exact, key(norm(a)), f)
  for (const f of foods) for (const a of [f.name, ...(CALLED[f.name] ?? '').split(';')]) {
    const w = norm(a)
    for (const x of w) vocab.add(x)
    const main = loose(w)
    if (!main.every((x) => KIND.has(x))) add(soft, sorted(main), f)
    const before = norm(a.replace(/,.*$/, ''))
    if (before.length) names.push({ f, have: new Set(w), head: before[before.length - 1], size: w.length })
  }
  return { exact, loose: soft, names, vocab }
}
let ours: Index | undefined, known: Index | undefined
const ourIndex = () => (ours ??= index(FOODS)), knownIndex = () => (known ??= index(KNOWN_FOODS))

function find(t: readonly string[], ix: Index, cover: boolean): Food | undefined {
  const soft = loose(t), hit = ix.exact.get(key(t)) ?? ix.exact.get(key(soft)) ?? (soft.length ? ix.loose.get(sorted(soft)) : undefined)
  if (hit || !cover || !soft.length || soft.every((w) => KIND.has(w))) return hit
  if (KIND.has(t[t.length - 1])) return undefined // a sauce needs its whole name: black garlic sauce is not black bean and garlic sauce
  // every word they typed is in one of its names, and so is what it is: "cream" is not cream cheese
  let best: Index['names'][number] | undefined
  for (const n of ix.names) if (soft.includes(n.head) && soft.every((w) => n.have.has(w)) && (!best || n.size < best.size)) best = n
  return best?.f
}
/** The food with this name, in our list, theirs, or the ones we know without numbers. Undefined when no name fits whole. */
export function knowFood(text: string, own: readonly Food[] = []): Food | undefined {
  const t = norm(text)
  if (!t.length) return undefined
  const mine = own.length ? index(own) : undefined, all = [...(mine ? [mine] : []), ourIndex(), knownIndex()]
  for (const ix of all) { const f = ix.exact.get(key(t)); if (f) return f }
  for (const ix of all) { const f = find(t, ix, false); if (f) return f }
  // "gouda cheese", "cod fish" and "cashew nuts" say twice what they are
  for (const extra of ['cheese', 'fish', 'nut', 'meat', 'bean', 'bread', 'pepper'].map(stemWord)) {
    if (t.length > 1 && t[t.length - 1] === extra) for (const ix of all) { const f = find(t.slice(0, -1), ix, false); if (f && (extra !== stemWord('cheese') || f.cat === 'dairy') && (extra !== 'fish' || f.cat === 'fish') && (extra !== 'nut' || f.cat === 'nuts') && (extra !== 'meat' || f.cat === 'protein' || f.cat === 'fish') && (extra !== 'bean' || f.cat === 'beans') && (extra !== stemWord('bread') || f.cat === 'grain') && (extra !== 'pepper' || f.cat === 'veg')) return f }
  }
  for (const ix of all) { const f = find(t, ix, true); if (f) return f }
  return undefined
}
/** Exactly a name we know, so nothing in it says how much: "2% milk", "1000 island", "half and half". */
export const exactName = (text: string): boolean => [ourIndex(), knownIndex()].some((ix) => ix.exact.has(key(norm(text))))
/** Is it the same name, so nothing has to be said about it? "Eggs" and "Egg". "Frozen broccoli" is not only "Broccoli". */
export const sameName = (typed: string, f: Food): boolean => key(norm(typed)) === key(norm(f.name))
/** A kind without a name, such as "sauce" or "dressing". */
export const onlyKind = (text: string): boolean => { const t = loose(norm(text)); return t.length > 0 && t.every((w) => KIND.has(w)) }
/** Words that make another food of it. */
const TURNS = new Set('cauliflower zucchini shirataki konjac vegan plant veggie meatless impossible beyond imitation mock nondairy keto lentil chickpea'.split(' ').map(stemWord))
/** These need their whole name: black garlic sauce is not honey garlic sauce. */
const NAMED = new Set('sauce dressing paste dip glaze marinade spread seasoning powder syrup jam mayo aioli'.split(' ').map(stemWord))
/** May this food stand in for these words, or do they say more than that? "Yum yum sauce" says more than "sauce". */
export function saysMore(typed: readonly string[], f: Food): boolean {
  const have = new Set(norm(`${f.name} ${ALSO[f.name] ?? ''}`)), t = loose(typed.map(stemWord)), hit = t.filter((w) => have.has(w))
  if (t.some((w) => TURNS.has(w) && !have.has(w))) return true
  return hit.length < t.length && (NAMED.has(t[t.length - 1]) || hit.every((w) => KIND.has(w)))
}
