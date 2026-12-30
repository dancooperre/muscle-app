import { DISHES } from '../data/dishes'
import { ALSO, FOODS, type Food } from '../data/foods'
import { withText } from './addons'
import type { Eaten } from './food'
import { produceIn, stemWord, words } from './foods'
import { saysPowder, scoopsOf } from './powder'
import { matchFood, readAmount, readLine } from './recipe'

/** One thing they ate, looked up in our food list. `guess`: some of their words did not fit the food we found. */
export interface MealLine { text: string; food?: Food; grams: number; guess?: boolean
  /** the words it came from, when one word stands for several foods, and how many of them */ dish?: string; times?: number
  /** it was on this food: its own words */ on?: string
  /** they made it themselves, so only what was in it counts */ own?: true }
/** What a line is about, in their words. */
export const saidOf = (l: MealLine): string => l.on ?? l.dish ?? l.text

const SMALL = /^(?:a|an|the|some|of|my|with|and|or|plain|fresh|small|medium|large|big|little|bit|cup|cups|glass|glasses|bowl|bowls|plate|slice|slices|piece|pieces|handful|scoop|scoops|spoon|tbsp|tsp|oz|ounces?|g|grams?|ml|lbs?|cooked|homemade|leftover|half|one|two|three|four|five|six|couple)$/
const NUMBERS: Record<string, string> = { two: '2', three: '3', four: '4', five: '5', six: '6', seven: '7', eight: '8', 'a couple of': '2', 'a couple': '2', 'half a': '1/2', 'half an': '1/2' }
const said = (t: string): string[] => words(t).filter((w) => !SMALL.test(w) && !/^\d+$/.test(w)).map(stemWord)
/** Does the food have every word they typed? */
const covers = (f: Food, t: string): boolean => { const have = new Set(words(`${f.name} ${ALSO[f.name] ?? ''}`).map(stemWord)); return said(t).every((w) => have.has(w)) }
const whole = (t: string, own: Food[]): boolean => { const f = matchFood(`${t} cooked`, own); return !!f && covers(f, t) }

const BY_NAME = new Map(FOODS.map((f) => [f.name, f]))
const COUNT = /(?:(\d+(?:\.\d+)?|an?|two|three|four|five|six|seven|eight|a couple of)\s+)?/.source
/** Dishes we know as a list of foods come out first. What is left is read word by word. */
function takeDishes(text: string): { rest: string; found: MealLine[][] } {
  const found: MealLine[][] = []
  let rest = text
  for (const d of DISHES) {
    rest = rest.replace(new RegExp(`(^|[^\\w])${COUNT}(?:${d.is.source})(?![\\w])`, 'gi'), (all: string, before: string, n: string | undefined, at: number, full: string) => {
      const words = all.slice(before.length).trim(), last = /(\S+)\s*$/.exec(full.slice(0, at))?.[1]
      if (/^salad$/i.test(words) && last && /[a-z]$/i.test(last) && !/^(?:and|with|my|some|small|big|large)$/i.test(last)) return all // "tuna salad" is its own food
      const c = n ? Number(NUMBERS[n.toLowerCase()] ?? (/^an?$/i.test(n) ? 1 : n)) : 1, times = !n && /[^s]s$/i.test(words) ? 2 : c > 0 && c <= 20 ? c : 1 // "tacos" is more than one
      found.push(d.parts.map(([name, g]) => ({ text: words, food: BY_NAME.get(name), grams: Math.round(g * times), guess: true, dish: words, times })))
      return `${before}\n@${found.length - 1}\n`
    })
  }
  return { rest, found }
}

/** "2 eggs, toast with butter and a coffee" becomes four things. "Mac and cheese" stays one, because our list knows it. */
export function splitMeal(text: string, own: Food[] = []): string[] {
  const out: string[] = []
  const cut = (t: string): void => {
    const s = t.trim().replace(/^(?:and|with|plus|then)\s+/i, '').replace(/[.!]+$/, '').trim()
    if (!s) return
    const m = /\s+(?:and|with|plus|on)\s+/i.exec(s)
    if (!m || whole(s, own)) { out.push(s); return }
    // the longest start that our list knows stays together: "mac and cheese and a salad"
    const cuts = [...s.matchAll(/\s+(?:and|with|plus|on)\s+/gi)]
    const at = [...cuts].reverse().find((c) => whole(s.slice(0, c.index), own)) ?? cuts[0]
    cut(s.slice(0, at.index)); cut(s.slice(at.index! + at[0].length))
  }
  for (const part of text.split(/\r?\n|;|\+|&|,(?!\d{3}\b)/)) cut(part)
  return out.slice(0, 20)
}

export function readMeal(text: string, own: Food[] = []): MealLine[] {
  const { rest, found } = takeDishes(text.replace(/^\s*(?:i (?:had|ate)|for (?:breakfast|lunch|dinner|a snack) i had)\s+/i, ''))
  const parts = splitMeal(rest, own)
  return parts.flatMap((t, k): MealLine | MealLine[] => {
    const dish = /^@(\d+)$/.exec(t)
    if (dish) return found[Number(dish[1])] ?? []
    if (/^(?:and|with|on|plus|an?|of|@\d+ .*)$/i.test(t)) return []
    const line = t.toLowerCase().replace(/^(a couple of|a couple|half an?|two|three|four|five|six|seven|eight)\b/, (x) => NUMBERS[x])
    // they ate it, so the cooked food is meant and not the raw one
    const r = readLine(`${line.replace(/^(\S*\s*)(?:glass|bowl|plate|mug|serving)(?:es|s)?\s+of\s+/, '$1').replace(/,/g, ' ')} cooked`, own)
    if (!r.food) return { text: t, grams: 0 }
    // milk or cream next to coffee or tea is a splash, not a glass
    const splash = /milk|cream/i.test(r.food.name) && !/\d/.test(line) && k > 0 && /coffee|tea\b/i.test(parts[k - 1])
    const many = !/\d/.test(line) && /[^s]s$/i.test(t) && /^1 /.test(r.food.portion) && !/cup|tbsp|tsp|oz/.test(r.food.portion) && !/s$/.test(r.food.name.replace(/,.*$/, '')) // "eggs" is more than one
    return { text: t, food: r.food, grams: Math.max(1, Math.round(splash ? 30 : many ? r.grams * 2 : r.grams)), ...(covers(r.food, t) && !many ? {} : { guess: true }) }
  })
}

/** Everything on the plate added up. */
export function mealTotal(lines: MealLine[]): Required<Omit<Eaten, 'at' | 'what' | 'powder'>> {
  const t = { kcal: 0, protein: 0, fiber: 0, produce: 0 }
  for (const { food: f, grams, own } of lines) {
    if (!f || own) continue
    t.kcal += (f.per.kcal * grams) / 100; t.protein += (f.per.protein * grams) / 100; t.fiber += ((f.per.fiber ?? 0) * grams) / 100
    t.produce += f.plants !== undefined ? (f.plants * grams) / f.grams : produceIn(f, grams)
  }
  return { ...t, kcal: Math.round(t.kcal), protein: Math.round(t.protein) }
}
/** Scoops of protein powder on the plate. */
export const mealScoops = (lines: MealLine[]): number => lines.reduce((n, l) => n + (l.food && !l.own ? scoopsOf(l.food, l.grams) : 0), 0)
/** Scoops in what someone under 18 typed, because only their words are kept: "2 scoops of Ghost whey". Without an amount it is one. */
export function textScoops(text: string): number {
  return splitMeal(text).reduce((sum, t) => {
    if (!saysPowder(t)) return sum
    const line = t.toLowerCase().replace(/^.*?(?=\b(?:\d+(?:\.\d+)?|a|an|one|two|three|four|five|six|half(?: an?)?) (?:heaping |level |big )?(?:scoops?|servings?|shakes?|bottles?)\b)/, '').replace(/^(a couple of|a couple|half an?|two|three|four|five|six|seven|eight)\b/, (x) => NUMBERS[x])
    const { n = 1, unit } = readAmount(line), grams = unit && /^(?:g|gr|grams?)$/.test(unit) ? n : unit && /^(?:oz|ounces?)$/.test(unit) ? n * 28.35 : undefined
    return sum + Math.min(20, grams === undefined ? (n > 0 ? n : 1) : grams / 30)
  }, 0)
}
/** What to call it in the list of today. */
export const mealName = (lines: MealLine[]): string => {
  const topped = new Set(lines.flatMap((l) => l.on ?? []))
  const n = lines.flatMap((l) => {
    if (l.on) return []
    const said = saidOf(l)
    // "chicken taco with guacamole and salsa"
    return topped.has(said) ? [`${said} ${withText(lines.flatMap((x) => (x.on === said && x.food ? [x.food] : []))).replace('With', 'with')}`] : l.food ? [l.food.name.replace(/,.*$/, '')] : []
  })
  return [...new Set(n)].join(', ').slice(0, 80)
}
/** Calories from a menu, as a food of one serving. */
export const menuFood = (name: string, kcal: number, protein: number): Food => ({ id: `q${name.toLowerCase().replace(/[^a-z0-9]+/g, '-').slice(0, 30)}`, name: name.slice(0, 80), cat: 'meal', portion: '1 serving', grams: 100, per: { kcal, protein, carbs: 0, fat: 0 } })
