import type { Units } from './types'
import { kgToLb, lbToKg } from './units'

/**
 * Reading a plan someone already has (pasted text, .csv, or the sheets of an .xlsx).
 * Everything happens on the phone. This file only turns cells into a ParsedPlan; the
 * review screen shows it and nothing is saved until the person approves.
 */

export type Part = 'warmup' | 'workout' | 'cooldown'

export type WeightSpec =
  | { kind: 'none' }
  | { kind: 'fixed'; kg: number; perHand?: boolean }
  /** "Normal 10-rep wt": left blank and asked at the first set */
  | { kind: 'ask'; reps: number }
  /** "15–20% lighter than Mon": worked out from that day's logged weight */
  | { kind: 'relative'; refDay: number; lo: number; hi: number; dir: 'lighter' | 'heavier' }

export interface ParsedItem {
  /** the row as written, for the review screen */
  raw: string
  /** name as written. More than one means "A or B": the first is picked, the others become the swap. */
  names: string[]
  notes: string[]
  part: Part
  sets?: number
  repsMin?: number
  repsMax?: number
  /** seconds for the whole item (cardio, a hold, a stretch) */
  seconds?: number
  /** seconds per set, for timed holds like "3 × 30 sec" */
  setSeconds?: number
  restSec?: number
  speed?: string
  incline?: string
  weight: WeightSpec
  /** "Rd 1" to "Rd 4" columns: number of rounds, and what each round says (reps) */
  rounds?: number
  roundReps?: (number | undefined)[]
  /** "3 x AMRAP", "3 sets to failure": as many clean reps as they can */
  amrap?: boolean
  /** "Up to 85 lbs": a limit, not a starting weight (kg) */
  maxKg?: number
}

export interface ParsedDay {
  name: string
  /** 0 = Monday, when the heading or tab name says which day */
  weekday?: number
  items: ParsedItem[]
  warnings: string[]
  /** the tab or section had a header row with an exercise column */
  hasTable?: boolean
  /** a tab with no exercise table (overview, rules): left out unless the person includes it */
  skipped?: boolean
}
export interface ParsedPlan { days: ParsedDay[]; warnings: string[] }

export interface Sheet { name: string; rows: unknown[][] }
export interface ParseOptions { units?: Units }

export const MAX_DAYS = 14
export const MAX_ITEMS_PER_DAY = 60
export const MAX_ROWS = 3000
export const MAX_TEXT = 300_000

const WEEKDAYS = ['mon', 'tue', 'wed', 'thu', 'fri', 'sat', 'sun']
export const weekdayFromText = (t: string): number | undefined => {
  const m = /^\s*(mon|tue|wed|thu|fri|sat|sun)[a-z]*\b/i.exec(t)
  return m ? WEEKDAYS.indexOf(m[1].toLowerCase()) : undefined
}

// ---- reading fragments out of text --------------------------------------------------------
const D = '(?:-|–|—|to)'
const RX_ASK = /normal\s*(\d{1,2})[\s-]*rep\s*(?:wt|weight|max|load)?\.?/i
const RX_REL = new RegExp(`(\\d{1,3}(?:\\.\\d+)?)(?:\\s*${D}\\s*(\\d{1,3}(?:\\.\\d+)?))?\\s*%\\s*(lighter|less|heavier|more)\\s*than\\s*([a-z]+)`, 'i')
const RX_ASK2 = /\b(?:normal|moderate|usual)\s+(?:(?:db|kb|bb|dumbbell|kettlebell|barbell)s?(?:\s+(?:wt|weight|load))?|(?:wt|weight|load))\b/i
// "3 x 8", "3–4 × 15–20", "3 sets of 10", "3 rounds of 10". Sets given as a range use the lower number.
const RX_SETSREPS = new RegExp(`(\\d{1,2})(?:\\s*${D}\\s*(\\d{1,2}))?\\s*(?:x|×|\\*|(?:sets?|rounds?)\\s*(?:of|x|×)?)\\s*(\\d{1,3})(?:\\s*${D}\\s*(\\d{1,3}))?(?:\\s*(sec(?:ond)?s?|secs?|min(?:ute)?s?|mins?)\\b)?`, 'i')
const RX_AMRAP_SETS = new RegExp(`(\\d{1,2})(?:\\s*${D}\\s*(\\d{1,2}))?\\s*(?:x|×|\\*)\\s*(?:amrap|max(?:imum)?(?:\\s*reps?)?|to\\s+failure|failure)\\b`, 'i')
const RX_FAIL_SETS = new RegExp(`(\\d{1,2})(?:\\s*${D}\\s*(\\d{1,2}))?\\s*(?:sets?|rounds?)\\s*(?:of\\s*)?(?:to\\s+failure|amrap|max)\\b`, 'i')
const RX_AMRAP = /\b(?:amrap|to\s+failure)\b/i
const RX_LIGHT = new RegExp(`(\\d{1,2})\\s*(?:light|warm-?up)\\s*(?:sets?\\s*)?(?:x|×|\\*|of)\\s*(\\d{1,3})(?:\\s*${D}\\s*(\\d{1,3}))?`, 'i')
const RX_ROUNDS = new RegExp(`(\\d{1,2})(?:\\s*${D}\\s*(\\d{1,2}))?\\s*(?:rounds?|sets?)\\b`, 'i')
const RX_PER = /(?:\/|\bper\b|\beach\b)\s*(arm|side|leg|dir|direction|hand|way)\b/i
const RX_UPTO = /\b(?:up\s*to|max(?:imum)?|no\s+more\s+than)\s*(\d{1,4}(?:[.,]\d+)?)\s*(lbs?|pounds?|kgs?|kilograms?|kilos?)\b/i
const RX_PCT = new RegExp(`(\\d{1,2}(?:\\.\\d+)?)(?:\\s*${D}\\s*(\\d{1,2}(?:\\.\\d+)?))?\\s*%`)
const RX_WT = new RegExp(`(\\d{1,4}(?:[.,]\\d+)?)(?:\\s*${D}\\s*(\\d{1,4}(?:[.,]\\d+)?))?\\s*(lbs?|pounds?|kgs?|kilograms?|kilos?)\\b(?:\\s*(?:\\/|per|each|a|an)\\s*(hand|side|arm|leg|dumbbell|db|bell|kb))?(\\s*each)?`, 'i')
const RX_WT_HASH = /(\d{1,4}(?:\.\d+)?)\s*#(?:\s*\/\s*(hand|side|arm|leg))?/
const RX_SPEED = new RegExp(`(\\d{1,2}(?:\\.\\d+)?)(?:\\s*${D}\\s*(\\d{1,2}(?:\\.\\d+)?))?\\s*(mph|km\\/h|kph|kmh)`, 'i')
const RX_INCLINE = /(\d{1,2}(?:\.\d+)?)\s*%?\s*incline|incline\s*(?:of|at|:)?\s*(\d{1,2}(?:\.\d+)?)\s*%?/i
const RX_TIME = new RegExp(`(\\d{1,3}(?:\\.\\d+)?)(?:\\s*${D}\\s*(\\d{1,3}(?:\\.\\d+)?))?\\s*(min(?:ute)?s?|mins?|sec(?:ond)?s?|secs?)\\b`, 'i')

const num = (s: string) => Number(s.replace(',', '.'))
const toKg = (v: number, unit: string): number => (/^(kg|kgs|kilo|kilos|kilogram|kilograms)$/i.test(unit) ? v : lbToKg(v))
// two decimals, so 85 lb shows back as 85 lb and not 85.1
const round1 = (n: number) => Math.round(n * 100) / 100
const midSec = (a: number, b: number | undefined, unit: string): number => {
  const mid = b !== undefined ? (a + b) / 2 : a
  return Math.round(/^min/i.test(unit) ? mid * 60 : mid)
}

interface Fragments {
  sets?: number; repsMin?: number; repsMax?: number; setSeconds?: number
  seconds?: number; speed?: string; incline?: string
  weight?: WeightSpec
  amrap?: boolean; light?: boolean; per?: string; maxKg?: number
  rest: string
}

/** Pull every number-ish fragment out of a piece of text. What is left over is the name or a note. */
export function extract(text: string, units: Units = 'imperial'): Fragments {
  let t = ` ${text} `
  const f: Fragments = { rest: '' }
  const cut = (m: RegExpExecArray) => { t = t.slice(0, m.index) + ' ' + t.slice(m.index + m[0].length) }
  let m: RegExpExecArray | null

  if ((m = RX_ASK.exec(t))) { f.weight = { kind: 'ask', reps: Math.min(30, Math.max(1, Number(m[1]))) }; cut(m) }
  else if ((m = RX_ASK2.exec(t))) { f.weight = { kind: 'ask', reps: 10 }; cut(m) }
  else if ((m = RX_REL.exec(t))) {
    const a = num(m[1]), b = m[2] ? num(m[2]) : a
    f.weight = { kind: 'relative', refDay: weekdayFromText(m[4]) ?? -1, lo: Math.min(a, b), hi: Math.max(a, b), dir: /light|less/i.test(m[3]) ? 'lighter' : 'heavier' }
    cut(m)
    if ((f.weight as { refDay: number }).refDay < 0) f.weight = { kind: 'ask', reps: 10 }
  }
  const lo2 = (a: string, b?: string) => Math.min(Number(a), b ? Number(b) : Number(a))
  if ((m = RX_AMRAP_SETS.exec(t)) || (m = RX_FAIL_SETS.exec(t))) { f.sets = lo2(m[1], m[2]); f.amrap = true; cut(m) }
  else if ((m = RX_LIGHT.exec(t))) {
    f.sets = Number(m[1]); f.light = true
    const a = Number(m[2]), b = m[3] ? Number(m[3]) : a
    f.repsMin = Math.min(a, b); f.repsMax = Math.max(a, b)
    cut(m)
  } else if ((m = RX_SETSREPS.exec(t))) {
    const a = Number(m[3]), b = m[4] ? Number(m[4]) : undefined
    f.sets = lo2(m[1], m[2])
    f.repsMin = Math.min(a, b ?? a)
    f.repsMax = Math.max(a, b ?? a)
    if (m[5]) { f.setSeconds = /^min/i.test(m[5]) ? a * 60 : a; f.repsMin = f.repsMax = a }
    cut(m)
  } else if ((m = RX_ROUNDS.exec(t))) { f.sets = lo2(m[1], m[2]); cut(m) }
  if (RX_AMRAP.test(t)) { f.amrap = true; t = t.replace(RX_AMRAP, ' ') }
  if (!f.weight) {
    if ((m = RX_UPTO.exec(t))) {
      f.maxKg = round1(toKg(num(m[1]), m[2])); f.weight = { kind: 'none' }
      cut(m)
    } else if ((m = RX_WT.exec(t))) {
      // "80–85 lbs": start at the lower number
      f.weight = { kind: 'fixed', kg: round1(toKg(num(m[1]), m[3])), ...(m[4] || m[5] ? { perHand: true } : {}) }
      cut(m)
    } else if ((m = RX_WT_HASH.exec(t))) {
      f.weight = { kind: 'fixed', kg: round1(lbToKg(num(m[1]))), ...(m[2] ? { perHand: true } : {}) }
      cut(m)
    } else if (/\b(bodyweight|body weight|bw)\b/i.test(t)) {
      f.weight = { kind: 'none' }
      t = t.replace(/\b(bodyweight|body weight|bw)\b/i, ' ')
    }
  }
  if ((m = RX_PER.exec(t))) { f.per = /^dir/i.test(m[1]) ? 'direction' : m[1].toLowerCase(); cut(m) }
  if ((m = RX_SPEED.exec(t))) { f.speed = `${m[1]}${m[2] ? `–${m[2]}` : ''} ${m[3].toLowerCase()}`; cut(m) }
  if ((m = RX_INCLINE.exec(t))) { f.incline = `${m[1] ?? m[2]}%`; cut(m) }
  else if (f.speed && (m = RX_PCT.exec(t))) { f.incline = `${m[1]}${m[2] ? `–${m[2]}` : ''}%`; cut(m) }
  if ((m = RX_TIME.exec(t))) { f.seconds = midSec(num(m[1]), m[2] ? num(m[2]) : undefined, m[3]); cut(m) }
  // "Bent over rows 4x8 135": a bare number at the end of a line with sets is the weight
  if (!f.weight && f.sets !== undefined && (m = /\s(\d{2,4}(?:[.,]\d+)?)\s*$/.exec(t))) {
    const w = bareWeight(m[1], units)
    if (w) { f.weight = w; t = t.slice(0, m.index) + ' ' }
  }
  f.rest = t.replace(/\s+/g, ' ').replace(/^[\s\-–—:,;|•*·/.]+|[\s\-–—:,;|•*·/]+$/g, '').trim()
  return f
}

/** A bare number in a weight column means the person's own units. */
export function bareWeight(text: string, units: Units): WeightSpec | undefined {
  const m = /^\s*(\d{1,4}(?:[.,]\d+)?)\s*$/.exec(text)
  if (!m) return undefined
  const v = num(m[1])
  return { kind: 'fixed', kg: round1(units === 'metric' ? v : lbToKg(v)) }
}

// ---- headers and rows ------------------------------------------------------------------------
type Role = 'name' | 'day' | 'setsreps' | 'sets' | 'reps' | 'weight' | 'rest' | 'notes' | 'time' | 'speed' | 'incline' | 'tempo' | { rd: number } | 'ignore'

/** Match a header by the words in it: "Target Sets × Reps", "Planned Reps" and "Form Notes" all count. */
export function headerRole(cell: string): Role | undefined {
  const t = cell.toLowerCase().replace(/[.:()]/g, ' ').replace(/\s+/g, ' ').trim()
  if (!t || !/[a-z0-9]/.test(t)) return undefined
  // logging columns the person fills in as they train: never the plan
  if (/\b(my|actual|logged|achieved|completed|performed)\b/.test(t)) return 'ignore'
  if (/^set\s*\d{1,2}$/.test(t) || /^(done|check|checked|complete|tick|ok|rir|rpe|rating|e ?\/ ?i ?\/ ?h)$/.test(t)) return 'ignore'
  const rd = /^(?:rd|round|r)\s*(\d{1,2})$/.exec(t)
  if (rd) return { rd: Number(rd[1]) }
  if (/^(day|weekday|workout day|day name)$/.test(t)) return 'day'
  const sets = /\bsets?\b/.test(t), reps = /\breps?\b|\brep range\b/.test(t)
  if (/\b(notes?|cues?|comments?|tips?|instructions?)\b/.test(t)) return 'notes'
  if (/\b(exercise|exercises|movement|lift|name|move)\b/.test(t) && !sets && !reps) return 'name'
  if (sets && reps) return 'setsreps'
  if (sets) return 'sets'
  if (reps) return 'reps'
  if (/\b(weight|load|wt|lbs?|kg|resistance)\b/.test(t)) return 'weight'
  if (/\brest\b/.test(t)) return 'rest'
  if (/\btempo\b/.test(t)) return 'tempo'
  if (/\bspeed\b/.test(t)) return 'speed'
  if (/\bincline\b/.test(t)) return 'incline'
  if (/\b(time|duration|minutes|mins?)\b/.test(t)) return 'time'
  return undefined
}

export type HeaderMap = Role[]
function asHeader(cells: string[]): HeaderMap | undefined {
  const roles = cells.map((c) => headerRole(c))
  const known = roles.filter((r) => r !== undefined)
  if (known.length < 2) return undefined
  const has = known.some((r) => r === 'name' || r === 'setsreps' || r === 'sets' || r === 'reps' || (typeof r === 'object'))
  if (!has) return undefined
  if (known.some((r) => r === 'ignore') && known.filter((r) => r !== 'ignore').length < 2) return undefined
  // a real exercise row also contains digits next to words like "3 x 8": headers do not
  if (cells.some((c) => RX_SETSREPS.test(c))) return undefined
  return roles.map((r) => r ?? 'ignore')
}

const SECTION: [RegExp, Part][] = [
  [/^(warm[\s-]?up|warmup|mobility|activation)s?\s*:?$/i, 'warmup'],
  [/^(cool[\s-]?down|cooldown|stretch(?:es|ing)?)\s*:?$/i, 'cooldown'],
  [/^(main|main (?:lifts?|work|sets?)|workout|lifting|strength|finisher|cardio|conditioning|accessor(?:y|ies))\s*:?$/i, 'workout'],
]
const sectionOf = (t: string): Part | undefined => SECTION.find(([rx]) => rx.test(t.trim()))?.[1]

const DAY_RX = /^\s*(?:(?:mon|tue|tues|wed|thu|thur|thurs|fri|sat|sun)[a-z]*|day\s*\d{1,2}|workout\s*[a-d1-9])\b\s*(?:[-–—:|·,]\s*(.*))?$/i
const FOCUS_RX = /^(push|pull|legs?|upper|lower|full[\s-]?body|arms|chest and back|shoulders and arms)(?:\s+(?:day|workout|[a-d]|\d))?\s*:?$/i

/** A line that names a day: "Monday", "Day 2 - Pull", "Push day:". Never a line with sets, reps or weights in it. */
export function dayHeading(t: string): { name: string; weekday?: number } | undefined {
  const s = t.trim().replace(/^#+\s*/, '').replace(/^[*_]+|[*_]+$/g, '').trim()
  if (!s || s.length > 60) return undefined
  const f = extract(s)
  if (f.sets !== undefined || f.weight || f.seconds !== undefined) return undefined
  if (DAY_RX.test(s) || FOCUS_RX.test(s)) return { name: s.replace(/\s*[:]\s*$/, '').trim(), weekday: weekdayFromText(s) }
  return undefined
}

const cellText = (v: unknown): string => {
  if (v === null || v === undefined) return ''
  if (typeof v === 'string') return v.replace(/[☐☑☒✓✔✗✘□■▢▣◻◼]/g, ' ').replace(/\s+/g, ' ').trim()
  if (typeof v === 'number') return Number.isFinite(v) ? String(Math.round(v * 1000) / 1000) : ''
  if (typeof v === 'boolean') return ''
  return ''
}

function restSeconds(t: string): number | undefined {
  let m = /^\s*(\d{1,2}):(\d{2})\s*$/.exec(t)
  if (m) return Number(m[1]) * 60 + Number(m[2])
  m = /^\s*(\d{1,3}(?:\.\d+)?)\s*(min(?:ute)?s?|mins?|m|sec(?:ond)?s?|secs?|s)?\s*$/i.exec(t)
  if (!m) return undefined
  const v = Number(m[1])
  const unit = (m[2] ?? '').toLowerCase()
  if (unit.startsWith('m')) return Math.round(v * 60)
  if (unit.startsWith('s')) return Math.round(v)
  return v <= 5 ? Math.round(v * 60) : Math.round(v)
}

/** "A or B", "A / B": the first one is used, the others are the one-tap swap. */
export function splitAlternatives(name: string): string[] {
  const parts = name.split(/\s+or\s+|\s+\/\s+|\s*\|\s*/i).map((p) => p.trim()).filter(Boolean)
  if (parts.length < 2) return [name.trim()]
  // "DB or BB curl": a short first half borrows the last word(s) of the second half
  return parts.slice(0, 3).map((p, i, all) => {
    if (i === 0 && p.split(' ').length === 1 && all[1] && /^(db|kb|bb|dumbbell|barbell|kettlebell|cable|machine|band)s?$/i.test(p)) return `${p} ${all[1].split(' ').slice(1).join(' ')}`.trim()
    return p
  })
}

const stripNumbering = (t: string) => t.replace(/^\s*(?:\d{1,2}[.)]|[A-Za-z]\d?[.)]|[-•*·]+)\s+/, '')

interface RowCtx { units: Units; header?: HeaderMap; part: Part }

function rowToItem(cells: string[], ctx: RowCtx): ParsedItem | undefined {
  const item: ParsedItem = { raw: cells.filter(Boolean).join(' | '), names: [], notes: [], part: ctx.part, weight: { kind: 'none' } }
  let nameText = ''
  const rd: { n: number; text: string }[] = []
  const take = (f: Fragments) => {
    if (f.sets !== undefined) { item.sets = f.sets; item.repsMin = f.repsMin; item.repsMax = f.repsMax }
    if (f.setSeconds !== undefined) item.setSeconds = f.setSeconds
    if (f.seconds !== undefined) item.seconds = f.seconds
    if (f.speed) item.speed = f.speed
    if (f.incline) item.incline = f.incline
    if (f.weight) item.weight = f.weight
    if (f.amrap) item.amrap = true
    if (f.maxKg) { item.maxKg = f.maxKg; item.notes.push(`Up to ${Math.round(kgToLb(f.maxKg) * 10) / 10} lb`) }
    if (f.per) item.notes.push(`Each ${f.per}`)
    if (f.light) item.notes.push('Light sets: warm-up weight')
  }
  cells.forEach((cell, i) => {
    if (!cell) return
    const role = ctx.header?.[i]
    if (role === 'ignore' || role === 'day') return
    if (role === 'notes') { item.notes.push(cell); return }
    if (role === 'tempo') { item.notes.push(`Tempo ${cell}`); return }
    if (typeof role === 'object') { rd.push({ n: role.rd, text: cell }); return }
    if (role === 'rest') { const r = restSeconds(cell); if (r !== undefined) item.restSec = r; else item.notes.push(cell); return }
    if (role === 'sets') {
      const sm = new RegExp(`^\\D*(\\d{1,2})(?:\\s*${D}\\s*(\\d{1,2}))?`).exec(cell)
      const n = sm ? Math.min(Number(sm[1]), sm[2] ? Number(sm[2]) : Number(sm[1])) : NaN
      if (Number.isFinite(n) && n > 0 && n <= 20) item.sets = n; else if (/amrap|failure/i.test(cell)) item.amrap = true; else item.notes.push(cell)
      return
    }
    if (role === 'reps') {
      const m = new RegExp(`^\\s*(\\d{1,3})(?:\\s*${D}\\s*(\\d{1,3}))?\\s*(?:reps?)?\\s*(?:(?:\\/|per|each)\\s*(arm|side|leg|dir|direction|hand|way))?\\s*$`, 'i').exec(cell)
      if (m) { const a = Number(m[1]), b = m[2] ? Number(m[2]) : a; item.repsMin = Math.min(a, b); item.repsMax = Math.max(a, b); if (m[3]) item.notes.push(`Each ${/^dir/i.test(m[3]) ? 'direction' : m[3].toLowerCase()}`); return }
      const f = extract(cell, ctx.units)
      if (f.amrap) { item.amrap = true; return }
      if (f.seconds !== undefined) { item.setSeconds = f.seconds; item.repsMin = item.repsMax = f.seconds; return }
      item.notes.push(cell)
      return
    }
    if (role === 'weight') {
      const bare = bareWeight(cell, ctx.units)
      if (bare) { item.weight = bare; return }
      if (/^(moderate|normal|usual|medium)$/i.test(cell)) { item.weight = { kind: 'ask', reps: 10 }; return }
      const f = extract(cell, ctx.units)
      // "3.0–3.5 mph, 10–11%" in a weight column belongs to the cardio block
      if (f.speed || f.incline) { if (f.speed) item.speed = f.speed; if (f.incline) item.incline = f.incline; if (f.rest) item.notes.push(f.rest); return }
      if (f.maxKg) { take(f); return }
      if (f.weight) { item.weight = f.weight; if (f.rest) item.notes.push(f.rest); return }
      if (/^(bw|body ?weight)$/i.test(cell)) return
      item.notes.push(cell)
      return
    }
    if (role === 'speed') { item.speed = /[a-z]/i.test(cell) ? cell : `${cell} mph`; return }
    if (role === 'incline') { item.incline = /%/.test(cell) ? cell : `${cell}%`; return }
    if (role === 'time') {
      const f = extract(/[a-z]/i.test(cell) ? cell : `${cell} min`, ctx.units)
      if (f.sets !== undefined) take(f)
      else if (f.seconds !== undefined) item.seconds = f.seconds
      else item.notes.push(cell)
      return
    }
    if (role === 'setsreps') { take(extract(cell, ctx.units)); return }
    // name column or no header: read everything out of the cell, the leftover is the name (or a note)
    const f = extract(cell, ctx.units)
    take(f)
    if (f.rest) {
      if (!nameText && (role === 'name' || role === undefined)) nameText = f.rest
      else item.notes.push(f.rest)
    }
  })
  if (rd.length) {
    rd.sort((a, b) => a.n - b.n)
    item.roundReps = rd.map((r) => { const m = /\d{1,3}/.exec(r.text); return m ? Number(m[0]) : undefined })
  }
  if (!nameText) return undefined
  nameText = stripNumbering(nameText)
  // totals, counters and repeated headers are not exercises
  if (!/[a-z]{2}/i.test(nameText) || /^(totals?|subtotals?|items?|sets completed|progress|volume|tempo|week\s*\d+|notes?)\s*:?(\s|$)/i.test(nameText)) return undefined
  // bracketed notes are set aside; the name is what is left
  const brackets: string[] = []
  const clean = nameText.replace(/[(\[{]([^)\]}]*)[)\]}]/g, (_m, n: string) => { if (n.trim()) brackets.push(n.trim()); return ' ' }).replace(/\s+/g, ' ').trim()
  if (brackets.length) item.notes.unshift(...brackets)
  if (!clean) return undefined
  // "Warm-up: 5 min bike" in the name itself
  const wm = /^(warm[\s-]?up|cool[\s-]?down)\s*[:\-–—]\s*(.+)$/i.exec(clean)
  let finalName = clean
  if (wm) { item.part = /^warm/i.test(wm[1]) ? 'warmup' : 'cooldown'; finalName = wm[2].trim() }
  item.names = splitAlternatives(finalName)
  item.notes = item.notes.map((n) => n.trim()).filter(Boolean)
  return item
}

// ---- whole documents ---------------------------------------------------------------------------
function newDay(name: string, weekday?: number): ParsedDay { return { name, weekday, items: [], warnings: [] } }

/** Rows of cells (a sheet, a CSV or pasted text) into days. A sheet name acts as the first day heading. */
export function parseRows(rows: unknown[][], sheetName: string | undefined, opts: ParseOptions = {}): ParsedDay[] {
  const units = opts.units ?? 'imperial'
  const days: ParsedDay[] = []
  let day: ParsedDay | undefined
  let rdCount = 0
  let header: HeaderMap | undefined
  let part: Part = 'workout'
  const heading = sheetName ? dayHeading(sheetName) ?? { name: sheetName.trim(), weekday: weekdayFromText(sheetName) } : undefined
  const start = (name: string, weekday?: number, keepHeader = false) => {
    day = newDay(name, weekday); days.push(day); part = 'workout'; rdCount = keepHeader ? rdCount : 0
    if (keepHeader) day.hasTable = true; else header = undefined
  }
  if (heading && heading.name) start(heading.name, heading.weekday)

  const list = rows.slice(0, MAX_ROWS).map((r) => r.map(cellText))
  // Only rows under the exercise header are exercises. Titles, subtitles, tempo lines and counters above it are skipped.
  const firstHeader = list.findIndex((cells) => { const f = cells.filter(Boolean); if (f.length < 2) return false; const h = asHeader(cells); return !!h && h.includes('name') })

  list.forEach((cells, ri) => {
    const filled = cells.filter(Boolean)
    if (!filled.length) return
    const above = firstHeader >= 0 && ri < firstHeader
    if (filled.length === 1) {
      const t = filled[0]
      const h = dayHeading(t)
      if (h) {
        // a sheet named like the first heading is not a second day
        if (day && !day.items.length && days.length === 1 && heading && heading.name !== t) { day.name = h.name; day.weekday = h.weekday ?? day.weekday }
        else start(h.name, h.weekday)
        return
      }
      if (above) return
      const sec = sectionOf(t)
      if (sec) { part = sec; return }
      // under a table header, a lone line with no numbers is a title, not an exercise
      if (header && !extract(t, units).sets && extract(t, units).seconds === undefined) return
    }
    if (above) return
    const hd = filled.length >= 2 ? asHeader(cells) : undefined
    if (hd) { header = hd; rdCount = hd.filter((r) => typeof r === 'object').length; if (!day) start(`Day ${days.length + 1}`, undefined, true); if (hd.includes('name') && day) day.hasTable = true; return }
    // a Day column splits the rows into days
    const dayAt = header ? header.indexOf('day') : -1
    if (dayAt >= 0 && cells[dayAt]) {
      const dn = cells[dayAt]
      if (!day || day.name !== dn) {
        if (day && !day.items.length && !day.warnings.length && days.length === 1 && heading) { day.name = dn; day.weekday = weekdayFromText(dn) ?? day.weekday }
        else { const h = header; start(dn, weekdayFromText(dn), true); header = h }
      }
    }
    if (!day) start(`Day ${days.length + 1}`)
    const item = rowToItem(cells, { units, header, part })
    if (!item) { if (filled.length === 1 && filled[0].length > 2) day!.warnings.push(`Skipped a line that is not an exercise: "${filled[0].slice(0, 60)}"`); return }
    if (item.roundReps && rdCount) item.rounds = rdCount
    if (day!.items.length >= MAX_ITEMS_PER_DAY) { if (!day!.warnings.some((w) => /too many/i.test(w))) day!.warnings.push(`Too many rows on ${day!.name}: only the first ${MAX_ITEMS_PER_DAY} are used.`); return }
    day!.items.push(item)
  })
  return days.filter((d) => d.items.length || d.warnings.length)
}

function finish(days: ParsedDay[], warnings: string[]): ParsedPlan {
  let out = days
  if (out.length > MAX_DAYS) { warnings.push(`This looks like ${out.length} days. Only the first ${MAX_DAYS} are used.`); out = out.slice(0, MAX_DAYS) }
  if (!out.some((d) => d.items.length)) warnings.push('We could not find any exercises. Check that each day has a heading and each exercise is on its own line or row.')
  return { days: out, warnings }
}

/** Pasted text. Tabs (copied from a spreadsheet) split cells; otherwise each line is one cell. */
export function parsePlanText(text: string, opts: ParseOptions = {}): ParsedPlan {
  const warnings: string[] = []
  let t = String(text ?? '')
  if (t.length > MAX_TEXT) { t = t.slice(0, MAX_TEXT); warnings.push('That is a lot of text. Only the first part was read.') }
  const rows = t.replace(/^\uFEFF/, '').split(/\r?\n/).map((l) => (l.includes('\t') ? l.split('\t') : [l]))
  return finish(parseRows(rows, undefined, opts), warnings)
}

/** A small CSV reader: quotes, escaped quotes, commas and line breaks inside quotes. */
export function parseCsvRows(text: string): string[][] {
  const rows: string[][] = []
  let row: string[] = [], cur = '', q = false
  const src = String(text ?? '').replace(/^\uFEFF/, '')
  for (let i = 0; i < src.length; i++) {
    const c = src[i]
    if (q) {
      if (c === '"') { if (src[i + 1] === '"') { cur += '"'; i++ } else q = false } else cur += c
    } else if (c === '"') q = true
    else if (c === ',' || c === ';') { row.push(cur); cur = '' }
    else if (c === '\n' || c === '\r') { if (c === '\r' && src[i + 1] === '\n') i++; row.push(cur); rows.push(row); row = []; cur = '' }
    else cur += c
    if (rows.length > MAX_ROWS) break
  }
  if (cur || row.length) { row.push(cur); rows.push(row) }
  return rows
}
export function parsePlanCsv(text: string, opts: ParseOptions = {}): ParsedPlan {
  const warnings: string[] = []
  let t = String(text ?? '')
  if (t.length > MAX_TEXT) { t = t.slice(0, MAX_TEXT); warnings.push('That file is big. Only the first part was read.') }
  return finish(parseRows(parseCsvRows(t), undefined, opts), warnings)
}

/** One day per sheet (tab). */
export function parsePlanSheets(sheets: Sheet[], opts: ParseOptions = {}): ParsedPlan {
  const days: ParsedDay[] = []
  for (const s of sheets.slice(0, MAX_DAYS)) {
    const found = parseRows(s.rows, s.name, opts)
    // a tab with no exercise table and nothing that reads like sets or reps (overview, rules, how-to) is left out by default
    for (const d of found) d.skipped = !d.hasTable && !d.items.some((i) => i.sets !== undefined || i.repsMin !== undefined || !!i.rounds)
    days.push(...found)
  }
  return finish(days, [])
}
