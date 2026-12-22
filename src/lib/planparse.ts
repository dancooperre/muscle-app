import type { Units } from './types'
import { lbToKg } from './units'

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
}

export interface ParsedDay {
  name: string
  /** 0 = Monday, when the heading or tab name says which day */
  weekday?: number
  items: ParsedItem[]
  warnings: string[]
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
const RX_SETSREPS = new RegExp(`(\\d{1,2})\\s*(?:x|×|\\*|sets?\\s*(?:of|x|×)?)\\s*(\\d{1,3})(?:\\s*${D}\\s*(\\d{1,3}))?(?:\\s*(sec(?:ond)?s?|secs?|min(?:ute)?s?|mins?)\\b)?`, 'i')
const RX_WT = /(\d{1,4}(?:[.,]\d+)?)\s*(lbs?|pounds?|kgs?|kilograms?|kilos?)\b(?:\s*(?:\/|per|each|a|an)\s*(hand|side|arm|leg|dumbbell|db|bell|kb))?(\s*each)?/i
const RX_WT_HASH = /(\d{1,4}(?:\.\d+)?)\s*#(?:\s*\/\s*(hand|side|arm|leg))?/
const RX_SPEED = /(\d{1,2}(?:\.\d+)?)\s*(mph|km\/h|kph|kmh)/i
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
  rest: string
}

/** Pull every number-ish fragment out of a piece of text. What is left over is the name or a note. */
export function extract(text: string, units: Units = 'imperial'): Fragments {
  let t = ` ${text} `
  const f: Fragments = { rest: '' }
  const cut = (m: RegExpExecArray) => { t = t.slice(0, m.index) + ' ' + t.slice(m.index + m[0].length) }
  let m: RegExpExecArray | null

  if ((m = RX_ASK.exec(t))) { f.weight = { kind: 'ask', reps: Math.min(30, Math.max(1, Number(m[1]))) }; cut(m) }
  else if ((m = RX_REL.exec(t))) {
    const a = num(m[1]), b = m[2] ? num(m[2]) : a
    f.weight = { kind: 'relative', refDay: weekdayFromText(m[4]) ?? -1, lo: Math.min(a, b), hi: Math.max(a, b), dir: /light|less/i.test(m[3]) ? 'lighter' : 'heavier' }
    cut(m)
    if ((f.weight as { refDay: number }).refDay < 0) f.weight = { kind: 'ask', reps: 10 }
  }
  if ((m = RX_SETSREPS.exec(t))) {
    const sets = Number(m[1]), a = Number(m[2]), b = m[3] ? Number(m[3]) : undefined
    f.sets = sets
    f.repsMin = Math.min(a, b ?? a)
    f.repsMax = Math.max(a, b ?? a)
    if (m[4]) { f.setSeconds = /^min/i.test(m[4]) ? a * 60 : a; f.repsMin = f.repsMax = a }
    cut(m)
  }
  if (!f.weight) {
    if ((m = RX_WT.exec(t))) {
      f.weight = { kind: 'fixed', kg: round1(toKg(num(m[1]), m[2])), ...(m[3] || m[4] ? { perHand: true } : {}) }
      cut(m)
    } else if ((m = RX_WT_HASH.exec(t))) {
      f.weight = { kind: 'fixed', kg: round1(lbToKg(num(m[1]))), ...(m[2] ? { perHand: true } : {}) }
      cut(m)
    } else if (/\b(bodyweight|body weight|bw)\b/i.test(t)) {
      f.weight = { kind: 'none' }
      t = t.replace(/\b(bodyweight|body weight|bw)\b/i, ' ')
    }
  }
  if ((m = RX_SPEED.exec(t))) { f.speed = `${m[1]} ${m[2].toLowerCase()}`; cut(m) }
  if ((m = RX_INCLINE.exec(t))) { f.incline = `${m[1] ?? m[2]}%`; cut(m) }
  if ((m = RX_TIME.exec(t))) { f.seconds = midSec(num(m[1]), m[2] ? num(m[2]) : undefined, m[3]); cut(m) }
  void units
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
type Role = 'name' | 'setsreps' | 'sets' | 'reps' | 'weight' | 'rest' | 'notes' | 'time' | 'speed' | 'incline' | 'tempo' | { rd: number } | 'ignore'

export function headerRole(cell: string): Role | undefined {
  const t = cell.toLowerCase().replace(/[.:]/g, '').replace(/\s+/g, ' ').trim()
  if (!t) return undefined
  if (/^(exercise|exercises|movement|lift|name|move)$/.test(t)) return 'name'
  if (/^(sets?\s*(x|×|\/|and|&)\s*reps?|reps?\s*(x|×|\/)\s*sets?|sets? ?reps?)$/.test(t)) return 'setsreps'
  if (/^sets?$/.test(t)) return 'sets'
  if (/^(reps?|rep range|reps? range)$/.test(t)) return 'reps'
  if (/^(weight|load|wt|lbs?|kg|weight \(.*\)|working weight)$/.test(t)) return 'weight'
  if (/^rest/.test(t)) return 'rest'
  if (/^(notes?|comments?|cues?|tips?)$/.test(t)) return 'notes'
  if (/^(time|duration|mins?|minutes)$/.test(t)) return 'time'
  if (/^speed/.test(t)) return 'speed'
  if (/^incline/.test(t)) return 'incline'
  if (/^tempo$/.test(t)) return 'tempo'
  if (/^(rir|rpe|done|check|✓)$/.test(t)) return 'ignore'
  const rd = /^(?:rd|round|r)\s*(\d{1,2})$/.exec(t)
  if (rd) return { rd: Number(rd[1]) }
  return undefined
}

export type HeaderMap = Role[]
function asHeader(cells: string[]): HeaderMap | undefined {
  const roles = cells.map((c) => headerRole(c))
  const known = roles.filter((r) => r !== undefined)
  if (known.length < 2) return undefined
  const has = known.some((r) => r === 'name' || r === 'setsreps' || r === 'sets' || r === 'reps' || (typeof r === 'object'))
  if (!has) return undefined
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
  if (typeof v === 'string') return v.replace(/\s+/g, ' ').trim()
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
  }
  cells.forEach((cell, i) => {
    if (!cell) return
    const role = ctx.header?.[i]
    if (role === 'ignore') return
    if (role === 'notes') { item.notes.push(cell); return }
    if (role === 'tempo') { item.notes.push(`Tempo ${cell}`); return }
    if (typeof role === 'object') { rd.push({ n: role.rd, text: cell }); return }
    if (role === 'rest') { const r = restSeconds(cell); if (r !== undefined) item.restSec = r; else item.notes.push(cell); return }
    if (role === 'sets') { const n = Number(cell.replace(/\D/g, '')); if (Number.isFinite(n) && n > 0 && n <= 20) item.sets = n; else item.notes.push(cell); return }
    if (role === 'reps') {
      const m = new RegExp(`^\\s*(\\d{1,3})(?:\\s*${D}\\s*(\\d{1,3}))?\\s*(?:reps?)?\\s*$`, 'i').exec(cell)
      if (m) { const a = Number(m[1]), b = m[2] ? Number(m[2]) : a; item.repsMin = Math.min(a, b); item.repsMax = Math.max(a, b); return }
      const f = extract(cell, ctx.units)
      if (f.seconds !== undefined) { item.setSeconds = f.seconds; item.repsMin = item.repsMax = f.seconds; return }
      item.notes.push(cell)
      return
    }
    if (role === 'weight') {
      const bare = bareWeight(cell, ctx.units)
      if (bare) { item.weight = bare; return }
      const f = extract(cell, ctx.units)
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
  const start = (name: string, weekday?: number) => { day = newDay(name, weekday); days.push(day); part = 'workout'; header = undefined; rdCount = 0 }
  if (heading && heading.name) start(heading.name, heading.weekday)

  for (const row of rows.slice(0, MAX_ROWS)) {
    const cells = row.map(cellText)
    const filled = cells.filter(Boolean)
    if (!filled.length) continue
    if (filled.length === 1) {
      const t = filled[0]
      const h = dayHeading(t)
      if (h) {
        // a sheet named like the first heading is not a second day
        if (day && !day.items.length && days.length === 1 && heading && heading.name !== t) { day.name = h.name; day.weekday = h.weekday ?? day.weekday }
        else start(h.name, h.weekday)
        continue
      }
      const sec = sectionOf(t)
      if (sec) { part = sec; continue }
    }
    const hd = filled.length >= 2 ? asHeader(cells) : undefined
    if (hd) { header = hd; rdCount = hd.filter((r) => typeof r === 'object').length; continue }
    if (!day) start(`Day ${days.length + 1}`)
    const item = rowToItem(cells, { units, header, part })
    if (!item) { if (filled.length === 1 && filled[0].length > 2) day!.warnings.push(`Skipped a line that is not an exercise: "${filled[0].slice(0, 60)}"`); continue }
    if (item.roundReps && rdCount) item.rounds = rdCount
    if (day!.items.length >= MAX_ITEMS_PER_DAY) { if (!day!.warnings.some((w) => /too many/i.test(w))) day!.warnings.push(`Too many rows on ${day!.name}: only the first ${MAX_ITEMS_PER_DAY} are used.`); continue }
    day!.items.push(item)
  }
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
  for (const s of sheets.slice(0, MAX_DAYS)) days.push(...parseRows(s.rows, s.name, opts))
  return finish(days, [])
}
