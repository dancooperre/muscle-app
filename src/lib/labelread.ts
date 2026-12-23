import type { Food, FoodCat, Nutri } from '../data/foods'
import { servingWords } from './barcode'
import { ALLERGEN_IDS, namedIn, type AllergenId } from './allergens'

/**
 * Turns the words a phone read from a photo of a label into numbers. Reading a photo goes wrong now and then, so nothing
 * is saved before the person has checked it, and what was not on the photo stays empty.
 */
export interface Label { /** grams or ml the numbers are for */ grams?: number; per?: 'serving' | '100'; n: Partial<Nutri>; has: AllergenId[]; /** calories do not match protein, carbs and fat */ odd: boolean; /** "2 scoops", when the label says so next to the grams */ words?: string }

const num = (s: string): number => Number(s.replace(',', '.'))
/** Letters that a phone takes for digits, only where a number is meant to be: "Og" is 0 g, "l2g" is 12 g. */
const digits = (t: string): string => t.replace(/(?<![A-Za-z])[Oo](?=\s?m?g\b)/g, '0').replace(/(?<![A-Za-z])[Il|](?=\s?m?g\b)/g, '1').replace(/(?<![A-Za-z\d])[Il|](?=\d)/g, '1').replace(/(\d)[Oo](?=\d|\s?m?g\b)/g, '$10').replace(/(\d)\s*[,.]\s*(\d)/g, '$1.$2').replace(/(?<![\d.])0(\d{1,2})(?=\s?m?g\b)/g, '0.$1')

/** Wide and folded labels put many nutrients on one line: "Sodium 125mg 5% Sugars 12g". Each one that has an amount gets its own line. */
const EACH = /[ ,;.(](?=(?:(?:total|sat(?:urated|\.)?|trans)\s*fat|(?<!(?:total|saturated|trans|sat\.?|from|low|reduced)\s{0,2})fat|of which\s*\w+|cholest\w*|sodium|total\s*carb\w*|dietary\s*fib(?:er|re)|(?<!dietary\s{0,2})fib(?:er|re)|total\s*sugars?|(?<!(?:total|added|which)\s{0,2})sugars?|incl(?:udes?|\.)?|protein|calories|vit(?:amin|\.)|calcium|iron|potas\w*|salt)\b[.:\s]*(?:less than\s*|<\s*)?[\dOo])/gi
const apart = (t: string): string => t.replace(EACH, '\n')

interface Got { sure?: number; /** a 9 at the end is often a g: "169" can be 16 g */ maybe: number[] }
function after(line: string, unit: 'g' | 'mg', whole = false): Got | undefined {
  const less = /(?:less than|<)\s*(\d+(?:\.\d+)?)\s*g/i.exec(line)
  if (less) return { sure: num(less[1]) / 2, maybe: [] }
  const m = /(\d+(?:\.\d+)?)\s*(mg|g|q)?(?![\d%])(?!\s*%)/i.exec(line)
  if (!m) return undefined
  const v = num(m[1])
  // a point between two digits is easily missed: "65 g" can be 6.5 g. Labels in the US have no points here, so there "69 g" is a 6 with the g read twice
  if (m[2]) return { sure: v, maybe: unit === 'g' && /^\d{2,3}$/.test(m[1]) ? (whole && /9$/.test(m[1]) ? [num(m[1].slice(0, -1)), v / 10] : [v / 10]) : [] }
  const cut = /^\d+(?:\.\d+)?9$/.test(m[1]) && unit === 'g' ? num(m[1].slice(0, -1)) : undefined
  return cut === undefined ? { maybe: [v] } : { maybe: [cut, v] }
}

const ROWS: [keyof Nutri | 'added' | 'salt', RegExp, 'g' | 'mg'][] = [
  ['sat', /sat(?:urated|\.)?\s*fat|of which\s*saturate\w*|saturates/i, 'g'],
  ['fat', /(?:total\s*)?fat\b(?!\s*cal)/i, 'g'],
  ['carbs', /(?:total\s*)?(?:car?bo?h?|carb)\w*|\w*hydrate\w*/i, 'g'],
  ['fiber', /(?:dietary\s*)?fib(?:er|re)/i, 'g'],
  ['sugar', /(?:total\s*|of which\s*)?sugars?\b/i, 'g'],
  ['protein', /prote[il1]ns?/i, 'g'],
  ['sodium', /sodium/i, 'mg'],
  ['salt', /\bsalt\b/i, 'g'],
]

export function readLabel(raw: string): Label {
  const lines = apart(raw).split(/\n+/).map((l) => digits(l.replace(/[|\\[\]{}]/g, (c) => (c === '|' ? '|' : ' ')).trim())).filter(Boolean), all = lines.join('\n')
  const got: Partial<Record<keyof Nutri | 'added' | 'salt', Got>> = {}, us = /total\s*(?:sugars|carb)|daily\s*value|amount\s*per\s*serving/i.test(all)
  for (const l of lines) {
    const add = /(?:incl(?:udes?|\.)?\s*)?(\d+(?:\.\d+)?)\s*(g|q|9)?\s*(?:of\s*)?added\s*sug/i.exec(l)
    if (add) { if (!got.added) got.added = add[2] ? { sure: num(add[1]), maybe: [] } : /9$/.test(add[1]) && add[1].length > 1 ? { sure: num(add[1].slice(0, -1)), maybe: [] } : { sure: num(add[1]), maybe: [] }; continue }
    if (/calories from|trans\s*fat|polyunsat|monounsat|sugar alcohol/i.test(l)) continue
    if (/hydrate\s*choice/i.test(l)) continue
    for (const [k, re, unit] of ROWS) {
      const m = re.exec(l)
      if (!m) continue
      const v = after(l.slice(m.index + m[0].length), unit, us && k !== 'fat' && k !== 'sat')
      if (v && !got[k]) got[k] = v
      if (v) break
    }
  }
  // calories: "Energy 2500 kJ / 598 kcal", or the big number after or under "Calories"
  const kc = /(\d{1,4}(?:\.\d+)?)\s*k?cal\b/i.exec(all.replace(/calories/gi, 'Calorics')), big = /amount\s*per\s*serving:?\s+(\d{1,4})\s*\n\s*calor[il1]es\s*(?:\n|$)/i.exec(all) ?? /(?:c|\b)alor[il1]es(?!\s*(?:from|a day))[^\d\n]*(?:\n[^\d\n]*)?(\d{1,4})\b/i.exec(all), kj = /(\d{2,4})\s*kj/i.exec(all)
  const kcal = kc ? num(kc[1]) : big ? num(big[1]) : kj ? Math.round(num(kj[1]) / 4.184) : undefined

  // choose between "16 g" and "169" with the calories: 9 for fat, 4 for carbs and protein
  const opts = (k: 'fat' | 'carbs' | 'protein'): (number | undefined)[] => (got[k] ? [...(got[k]!.sure !== undefined ? [got[k]!.sure] : []), ...got[k]!.maybe] : [undefined])
  let best: { fat?: number; carbs?: number; protein?: number; off: number } | undefined
  for (const fat of opts('fat')) for (const carbs of opts('carbs')) for (const protein of opts('protein')) {
    const off = kcal === undefined ? 0 : Math.abs(9 * (fat ?? 0) + 4 * (carbs ?? 0) + 4 * (protein ?? 0) - kcal)
    if (!best || off < best.off - 0.5) best = { fat, carbs, protein, off }
  }
  // what was really read wins when it fits the calories well enough, because labels round
  const read = { fat: got.fat?.sure, carbs: got.carbs?.sure, protein: got.protein?.sure }
  if (read.fat !== undefined && read.carbs !== undefined && read.protein !== undefined) { const off = kcal === undefined ? 0 : Math.abs(9 * read.fat + 4 * read.carbs + 4 * read.protein - kcal); if (off <= Math.max(12, (kcal ?? 0) * 0.12)) best = { ...read, off } }
  const part = (k: 'sat' | 'fiber' | 'sugar' | 'added', most?: number): number | undefined => { const g = got[k]; return g && [...(g.sure !== undefined ? [g.sure] : []), ...g.maybe].find((x) => most === undefined || x <= most + 0.5) }
  const total = part('sugar', best?.carbs), added = part('added', best?.carbs), salt = got.salt?.sure ?? got.salt?.maybe[0], sod = got.sodium?.sure ?? got.sodium?.maybe[0]
  const sodium = sod !== undefined ? sod : salt !== undefined && salt <= 100 ? Math.round((salt / 2.5) * 1000) : undefined
  const n: Partial<Nutri> = { kcal, protein: best?.protein, carbs: best?.carbs, fat: best?.fat, fiber: part('fiber', best?.carbs), sugar: added ?? total, sat: part('sat', best?.fat), sodium }
  for (const k of Object.keys(n) as (keyof Nutri)[]) if (n[k] === undefined || !Number.isFinite(n[k])) delete n[k]

  // which amount the numbers are for
  const h = /per\s*100\s*(?:g|ml|q|9)/i.exec(all), s = /per\s*(?:serving|portion)|amount\s*\/?\s*(?:per\s*)?serving/i.exec(all)
  const hundred = !!h && (!s || h.index < s.index)
  const size = lines.map((l, k) => (/\w?erv\w*\s*size|portion|serving\s*\(|\bper serving/i.test(l) ? `${l} ${lines[k + 1] ?? ''}` : '')).filter(Boolean).join(' ')
  const inside = /\(\s*(\d+(?:\.\d+)?)\s*(g|ml|q)?\s*\)?/i.exec(size), plain = /(\d+(?:\.\d+)?)\s*(g|ml)\b/i.exec(size)
  const words = servingWords(/(?:serv\w*\s*size|portion|per\s*serving)\W*(.*)$/i.exec(size)?.[1])
  const clip = (m: RegExpExecArray) => (!m[2] && /\d9$/.test(m[1]) ? num(m[1].slice(0, -1)) : num(m[1]))
  const serving = inside ? clip(inside) : plain ? num(plain[1]) : undefined
  const grams = hundred ? 100 : serving && serving <= 2000 ? serving : undefined
  const energy = best && n.kcal !== undefined && n.fat !== undefined && n.carbs !== undefined && n.protein !== undefined ? best.off : 0
  return { ...(words && grams && !hundred ? { words } : {}), ...(grams ? { grams, per: hundred ? '100' as const : 'serving' as const } : {}), n, has: allergensOn(raw), odd: energy > Math.max(25, (n.kcal ?? 0) * 0.25) }
}
const FULL = ['kcal', 'protein', 'carbs', 'fat'] as const
export const isFull = (l: Label): boolean => !!l.grams && !l.odd && FULL.every((k) => l.n[k] !== undefined)
/** The same photo read in more than one way: the reading that adds up leads, and the others fill in what it missed. */
export function together(all: Label[]): Label {
  const score = (l: Label) => Object.keys(l.n).length + (l.odd ? -4 : FULL.every((k) => l.n[k] !== undefined) ? 3 : 0)
  const list = [...all].sort((a, b) => score(b) - score(a)), top = list[0], out: Label = { ...top, n: { ...top.n } }
  for (const l of list.slice(1)) {
    if (!out.grams && l.grams) { out.grams = l.grams; out.per = l.per }
    if (!out.words && l.words && l.grams === out.grams) out.words = l.words
    for (const [k, v] of Object.entries(l.n) as [keyof Nutri, number][]) out.n[k] ??= v
    out.has = ALLERGEN_IDS.filter((x) => out.has.includes(x) || l.has.includes(x))
  }
  const { kcal, fat, carbs, protein } = out.n
  if (kcal !== undefined && fat !== undefined && carbs !== undefined && protein !== undefined) out.odd = Math.abs(9 * fat + 4 * carbs + 4 * protein - kcal) > Math.max(25, kcal * 0.25)
  return out
}
/** What the ingredients list and the "Contains" line name. */
export function allergensOn(raw: string): AllergenId[] {
  const t = raw.replace(/-\n/g, '').replace(/\n/g, ' '), parts = t.match(/(?:ingredients?|contains?|may contain|traces)\b[^]*?(?=(?:nutrition|amount per|calories|distributed|manufactured|best before)|$)/gi) ?? []
  const s = new Set(parts.flatMap((x) => namedIn(x)))
  return ALLERGEN_IDS.filter((x) => s.has(x))
}
/** Enough numbers to be worth showing. */
export const isLabel = (l: Label): boolean => ['kcal', 'protein', 'carbs', 'fat', 'sodium'].filter((k) => l.n[k as keyof Nutri] !== undefined).length >= 3

const NOISE = /^(?:net|wt|oz|lbs?|grams?|new|the|and|with|per|serving|calories|protein|fat|free|made|real|great|taste|since|percent|daily|value|ingredients?|usa|com|www)$/i
export interface Seen { text: string; /** how tall it is on the photo */ height: number; sure: number }
/** The biggest words on the front of a pack, in reading order: usually the brand and what it is. */
export function namesOn(words: Seen[], most = 5): string {
  const ok = words.map((w, k) => ({ ...w, k, text: w.text.replace(/[^\p{L}\d'&%-]/gu, '') })).filter((w) => w.sure >= 55 && /\p{L}{3}/u.test(w.text) && !NOISE.test(w.text))
  const top = Math.max(0, ...ok.map((w) => w.height)), seen = new Set<string>()
  return ok.filter((w) => w.height >= top * 0.3).sort((a, b) => b.height - a.height).filter((w) => { const t = w.text.toLowerCase(); if (seen.has(t)) return false; seen.add(t); return true }).slice(0, most).sort((a, b) => a.k - b.k).map((w) => w.text).join(' ').slice(0, 60)
}

/** A food to start the form with. Empty numbers stay empty. */
export function foodFrom(l: Label, name = '', cat: FoodCat = 'meal'): Food {
  const g = l.grams ?? 0, per = g ? Object.fromEntries(Object.entries(l.n).map(([k, v]) => [k, (v / g) * 100])) : {}
  return { id: `m${Date.now().toString(36)}`, name, cat, portion: l.per === '100' ? '100 g' : l.words ?? '1 serving', grams: g, per: per as unknown as Nutri, ...(l.has.length ? { has: l.has } : {}) }
}
