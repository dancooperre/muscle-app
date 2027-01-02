import { SCALE_NUMBERS, type ScaleId, type ScaleNumber } from '../data/scale'
import type { Units } from './types'
import { lbToKg, showWeight } from './units'

/**
 * Finds the scale numbers on a screenshot of any scale app, by the names next to, above or under each number.
 * It works on the phone, for any brand. What is not clear stays empty, and the person checks the form before saving.
 */
export interface Spot { text: string; /** the middle of it on the picture, and its size */ x: number; y: number; w: number; h: number }
type Unit = '%' | 'lb' | 'kg' | 'kcal' | 'years' | ''
export interface Found { v: number; unit: Unit }
export type ScaleRead = Partial<Record<ScaleId | 'weight', Found>>

/** Names of other things, which keep their own number. They go first: "fat-free body weight" is not a weight. */
const OTHER = /fat\s*-?\s*free|\blean|heart|pulse|score|goal|target|ideal|standard\s*weight|control|body\s*type|physique|obesity|trend|change|since|\blast\b|average|\barms?\b|\blegs?\b|trunk|waist|\bhips?\b|to\s*(?:lose|gain)|muscle\s*quality|balance/i
const NAMES: [ScaleId | 'weight', RegExp][] = [
  ['subcutaneous', /sub-?\s*cut\w*\s*(?:fat)?/i], ['visceral', /visc\w*\s*(?:fat)?/i], ['skeletal', /skelet\w*\s*(?:muscles?)?|\bsmm\b/i],
  ['metabolic', /metab\w*\s*age|(?:body|physical)\s*age/i], ['bmr', /\b[br]mr\b|(?:basal|resting)\s*(?:metab\w*|energy|calor\w*)/i],
  ['bmi', /\bbmi\b|body\s*mass\s*index/i], ['bone', /\bbones?/i], ['water', /water|hydration|\btbw\b/i], ['protein', /protein/i],
  ['fat', /body\s*fat|fat\s*(?:mass|ratio|rate|percent\w*|%)|^\W*fat\W*$|\bpbf\b|\bbfm\b/i], ['muscle', /muscles?/i], ['weight', /weight/i],
]
/** words that may stand next to a name or a number without changing it */
const SMALL = /\b(?:normal|standard|healthy|good|great|excellent|fair|poor|low|lower|high|higher|slightly|very|above|below|over|under|overweight|underweight|obese|athlete|fit|fitness|optimal|acceptable|perfect|average|mass|rate|ratio|level|index|rating|grade|percent(?:age)?|content|total|body|current|weight|fat|bmi|st|lbs?|kgs?|k?cal|kj|years?|yrs?|old|day)\b/gi
const letters = (t: string) => t.replace(SMALL, '').replace(/[^a-z]/gi, '').length

const NUM = /^[^\da-z+\-−–▲▼↑↓<>]*(\d{1,3}(?:,\d{3})(?!\d)|\d{1,4}(?:[.,]\d{1,2})?)\s*(%|lbs?\b|kgs?\b|k?cal\b|kj\b|years?\b|yrs?\b)?\s*(.*)$/i
const STONE = /^\D{0,2}(\d{1,2})\s*st\.?\s*(?:(\d{1,2}(?:[.,]\d)?)\s*(?:lbs?)?)?\b/i
function numberIn(text: string): Found | undefined {
  const t = text.trim(), st = STONE.exec(t)
  if (st) return { v: Number(st[1]) * 14 + Number((st[2] ?? '0').replace(',', '.')), unit: 'lb' }
  // "18.5 - 25" is a range, "7:32" a time and "12/24" a date
  if (/\d\s*[-–−~:/]\s*\d/.test(t)) return undefined
  const m = NUM.exec(t)
  if (!m || letters(m[3]) || /\d/.test(m[3])) return undefined
  const v = Number(/,\d{3}$/.test(m[1]) ? m[1].replace(',', '') : m[1].replace(',', '.')), u = (m[2] ?? '').toLowerCase()
  if (u === 'kj') return { v: Math.round(v / 4.184), unit: 'kcal' }
  return { v, unit: u === '%' ? '%' : u.startsWith('lb') ? 'lb' : u.startsWith('kg') ? 'kg' : u.endsWith('cal') ? 'kcal' : u.startsWith('y') ? 'years' : '' }
}
interface Name { id: ScaleId | 'weight' | 'other'; part: boolean; mass: boolean; at: Spot; own?: Found }
function nameIn(s: Spot): Name | undefined {
  const hit = NAMES.find(([, re]) => re.test(s.text)), other = OTHER.test(s.text)
  if (!hit && !other) return undefined
  const m = hit && hit[1].exec(s.text)!, rest = m ? s.text.slice(0, m.index) + ' ' + s.text.slice(m.index + m[0].length) : ''
  // a sentence about a number is not its name
  if (!other && letters(rest) > 3) return undefined
  // "Body fat % 18.2" has its number in the same piece of text
  const tail = m ? s.text.slice(m.index + m[0].length).replace(/^[^\d+\-−–]*/, '') : ''
  return { id: other ? 'other' : hit![0], part: /%|percent|ratio|\brate\b|\bpbf\b/i.test(s.text.replace(/\d\s*%/g, '')), mass: /mass|\bsmm\b|\bbfm\b/i.test(s.text), at: s, ...(tail && !other ? { own: numberIn(tail) } : {}) }
}

/** "lb" looks like "Ib" or "1b" in many letters. */
const tidy = (t: string) => t.replace(/(^|\d|\s)\s*[Il1|]b(s?)(?![a-z])/g, '$1 lb$2').trim()

/** Words and units that stand close together on one line belong together: "182.4" and a small "lb". */
function joined(spots: Spot[]): Spot[] {
  const out: Spot[] = []
  for (const s of [...spots].sort((a, b) => a.x - a.w / 2 - (b.x - b.w / 2))) {
    const unit = /^\W*(?:%|lbs?|kgs?|k?cal|kj|years?|yrs?|st)\W*$/i.test(s.text) || s.text === '%', num = (t: string) => /\d\W*$/.test(t)
    const b = out.find((o) => {
      const gap = s.x - s.w / 2 - (o.x + o.w / 2), tall = Math.max(o.h, s.h)
      if (gap < -0.5 * tall) return false
      if (unit && num(o.text)) return gap < 1.1 * o.h && Math.abs(o.y - s.y) < 0.6 * tall
      // two words of one name
      return !/\d/.test(o.text + s.text) && gap < 0.5 * tall && Math.abs(o.y - s.y) < 0.3 * tall && Math.min(o.h, s.h) > 0.6 * tall
    })
    if (!b) { out.push({ ...s }); continue }
    const l = Math.min(b.x - b.w / 2, s.x - s.w / 2), r = Math.max(b.x + b.w / 2, s.x + s.w / 2)
    Object.assign(b, { text: `${b.text} ${s.text}`, x: (l + r) / 2, w: r - l })
  }
  return out
}

const WAYS = ['right', 'below', 'above'] as const
type Way = (typeof WAYS)[number]
/** How far b is from a that way, or nothing when it is not there. */
function far(a: Spot, b: Spot, way: Way): number | undefined {
  const tall = Math.max(a.h, b.h)
  if (way === 'right') { const gap = b.x - b.w / 2 - (a.x + a.w / 2); return gap > -0.3 * tall && Math.abs(a.y - b.y) < 0.6 * tall ? Math.max(0, gap) : undefined }
  const gap = (way === 'below' ? b.y - a.y : a.y - b.y) - (a.h + b.h) / 2, over = Math.min(a.x + a.w / 2, b.x + b.w / 2) - Math.max(a.x - a.w / 2, b.x - b.w / 2)
  return gap > -0.4 * tall && gap < 2.5 * tall && over > 0.3 * Math.min(a.w, b.w) ? Math.max(0, gap) : undefined
}

/** The number with the unit it must have for this name, or nothing when it can not be right. */
function fits(n: Name, f: Found, screen: 'lb' | 'kg' | undefined): Found | undefined {
  const inKg = (v: number, u: Unit) => (u === 'lb' ? lbToKg(v) : v), mass = (u: Unit) => u === 'lb' || u === 'kg'
  if (n.id === 'other') return f
  if (n.id === 'weight') { const unit = f.unit || screen; return unit && mass(unit) && inKg(f.v, unit) >= 20 && inKg(f.v, unit) <= 400 ? { v: f.v, unit } : undefined }
  const x = SCALE_NUMBERS.find((y) => y.id === n.id)!
  if (x.unit === '' || x.unit === 'kcal' || x.unit === 'years') return (f.unit === '' || f.unit === x.unit) && f.v >= x.lo && f.v <= x.hi && (x.unit === '' || Number.isInteger(f.v)) ? { v: f.v, unit: x.unit } : undefined
  // no unit on the screen: the name says it, or the unit of the weight does
  const unit: Unit | undefined = f.unit || (n.part ? '%' : x.unit === 'mass' || n.mass ? screen : '%')
  if (!unit || !(unit === '%' || mass(unit))) return undefined
  if ((unit === '%') === (x.unit === '%')) { const v = inKg(f.v, unit); return v >= x.lo && v <= x.hi ? { v: f.v, unit } : undefined }
  return x.both && f.v > 0 && (unit === '%' ? f.v < 100 : inKg(f.v, unit) < 200) ? { v: f.v, unit } : undefined
}

/** `lastKg` is their weight from before. It tells pounds from kilos when the small unit could not be read: one of the two is far off. */
export function readScale(spots: Spot[], lastKg?: number): ScaleRead {
  const all = joined(spots.map((s) => ({ ...s, text: tidy(s.text) }))), names = all.map(nameIn).filter((n) => !!n), named = new Set(names.map((n) => n.at))
  const values = all.filter((s) => !named.has(s)).flatMap((at) => { const f = numberIn(at.text); return f ? [{ at, f }] : [] })
  const units = [...values.map((v) => v.f.unit), ...names.map((n) => n.own?.unit)], lb = units.includes('lb'), kg = units.includes('kg'), seen = lb === kg ? undefined : lb ? 'lb' : 'kg'
  const near = (v: number) => (lastKg ? (['lb', 'kg'] as const).find((u) => Math.abs((u === 'lb' ? lbToKg(v) : v) / lastKg - 1) < 0.2) : undefined)
  const big = [...values].sort((a, b) => b.at.h - a.at.h)[0], title = names.find((n) => n.id === 'weight')
  const beside = title && values.map((v) => ({ v, d: Math.min(...WAYS.map((w) => far(title.at, v.at, w) ?? Infinity)) })).filter((x) => x.d < Infinity).sort((a, b) => a.d - b.d)[0]?.v
  const screen = seen ?? (lb || kg ? undefined : near((title ? beside : big)?.f.v ?? 0))
  const got: { n: Name; f: Found }[] = names.flatMap((n) => { const f = n.own && fits(n, n.own, screen); return f ? [{ n, f }] : [] })
  // "-0.4 kg since last week" has its own number too, and takes no other
  const used = new Set<Spot>(), done = new Set([...got.map((g) => g.n), ...names.filter((n) => n.id === 'other' && /\d/.test(n.at.text))])

  const pairs = (way: Way) => {
    const taken = new Set(used), list: { n: Name; f: Found; at: Spot; near: number }[] = []
    const all = names.filter((n) => !done.has(n)).flatMap((n) => values.flatMap(({ at, f }) => {
      const d = far(n.at, at, way)
      // another name in between has the better right to it
      if (d === undefined || taken.has(at) || names.some((o) => { const e = o === n ? undefined : far(n.at, o.at, way); return e !== undefined && e < d && far(o.at, at, way) !== undefined })) return []
      const ok = fits(n, f, screen)
      // the first number that way is the one: when it can not be right, nothing is
      return [{ n, at, d, ok }]
    })).sort((a, b) => a.d - b.d)
    const seen = new Set<Name>()
    for (const { n, at, d, ok } of all) {
      if (seen.has(n) || taken.has(at)) continue
      seen.add(n)
      if (ok) { taken.add(at); list.push({ n, f: ok, at, near: 1 / (1 + d / (4 * n.at.h)) }) }
    }
    return list
  }
  // one screen has one layout: the way that explains most numbers best goes first, and the others fill what is left
  const score = Object.fromEntries(WAYS.map((way) => [way, pairs(way).reduce((s, x) => s + 1 + x.near, 0)])) as Record<Way, number>
  for (const way of [...WAYS].sort((a, b) => score[b] - score[a])) for (const p of pairs(way)) { got.push(p); used.add(p.at); done.add(p.n) }

  const out: ScaleRead = {}
  for (const { n, f } of got) {
    if (n.id === 'other') continue
    const was = out[n.id], own = SCALE_NUMBERS.find((x) => x.id === n.id)?.unit === '%' ? '%' : undefined
    // shown twice, as a weight and as a part: the one we keep goes first
    if (!was || (own ? was.unit !== '%' && f.unit === '%' : was.unit === '%' && f.unit !== '%')) out[n.id] = f
  }
  // the weight is often just the biggest number, without a name
  if (!out.weight) {
    const w = big && !used.has(big.at) && (big.f.unit || (screen && near(big.f.v) === screen)) ? fits({ id: 'weight', part: false, mass: true, at: big.at }, big.f, screen) : undefined
    if (w) out.weight = w
  }
  return out
}

/** What goes in the boxes of the form: the text, and if it is the other unit than the one we keep. */
export function boxesOf(read: ScaleRead, list: ScaleNumber[], u: Units): { weight?: string; text: Partial<Record<ScaleId, string>>; flip: Partial<Record<ScaleId, boolean>> } {
  const show = ({ v, unit }: Found) => String(unit === 'lb' || unit === 'kg' ? (unit === (u === 'metric' ? 'kg' : 'lb') ? v : showWeight(unit === 'lb' ? lbToKg(v) : v, u)) : v)
  const text: Partial<Record<ScaleId, string>> = {}, flip: Partial<Record<ScaleId, boolean>> = {}
  for (const x of list) { const f = read[x.id]; if (f) { text[x.id] = show(f); flip[x.id] = !!x.both && (f.unit === '%') !== (x.unit === '%') } }
  return { ...(read.weight ? { weight: show(read.weight) } : {}), text, flip }
}
