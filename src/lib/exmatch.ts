import { EXERCISES, NICKNAMES, type Exercise } from '../data/exercises'
import type { Equipment } from './types'

/**
 * Matching an exercise name from someone's plan to the library.
 *  1. Tidy the name (DB = dumbbell, KB = kettlebell, bracketed notes set aside).
 *  2. Match on the name or a known nickname, with the same equipment.
 *  3. Only a close match: show it and ask. Never swap silently.
 *  4. No match: the caller keeps it as the user's own exercise.
 */

const ABBREV: Record<string, string> = {
  db: 'dumbbell', dbs: 'dumbbell', dumbell: 'dumbbell', dumbbells: 'dumbbell',
  kb: 'kettlebell', kbs: 'kettlebell', kettlebells: 'kettlebell', kettle: 'kettlebell',
  bb: 'barbell', barbells: 'barbell', bar: 'barbell',
  bw: 'bodyweight', bodyweight: 'bodyweight',
  cables: 'cable', machines: 'machine', bands: 'band', resistance: 'band',
  w: 'with', wo: 'without', ez: 'ez',
}
const EQUIP_WORDS: Record<string, Equipment> = {
  dumbbell: 'dumbbells', barbell: 'barbell', kettlebell: 'kettlebells', cable: 'cables', machine: 'machines', band: 'bands', bodyweight: 'bodyweight',
}
const STOP = new Set(['and', 'the', 'a', 'an', 'with', 'on', 'of', 'to', 'for', 'in'])

export interface Tidy {
  /** words that describe the move, with equipment words taken out */
  core: string[]
  /** equipment the person named, if any */
  equip?: Equipment
  /** bracketed notes, set aside */
  notes: string[]
}

const singular = (w: string): string => (w.length > 3 && w.endsWith('s') && !w.endsWith('ss') && !w.endsWith('us') ? w.slice(0, -1) : w)

export function tidyName(raw: string): Tidy {
  const notes: string[] = []
  let t = String(raw ?? '')
  t = t.replace(/[(\[{]([^)\]}]*)[)\]}]/g, (_m, n: string) => { if (n.trim()) notes.push(n.trim()); return ' ' })
  t = t.toLowerCase().replace(/&/g, ' and ').replace(/['’`]/g, '').replace(/[^a-z0-9]+/g, ' ').trim()
  const core: string[] = []
  let equip: Equipment | undefined
  for (const w0 of t.split(' ').filter(Boolean)) {
    const w = ABBREV[w0] ?? w0
    const eq = EQUIP_WORDS[w]
    if (eq) { equip = equip ?? eq; continue }
    if (STOP.has(w)) continue
    core.push(singular(w))
  }
  return { core, equip, notes }
}

const coreKey = (core: string[]) => core.join(' ')

interface Entry { id: string; key: string; core: string[]; equip: Equipment; exact: boolean }
let INDEX: Entry[] | undefined
function index(): Entry[] {
  if (INDEX) return INDEX
  const out: Entry[] = []
  for (const e of EXERCISES) {
    const names = [e.name, ...(NICKNAMES[e.id] ?? [])]
    names.forEach((n, i) => {
      const t = tidyName(n)
      // the library name's own equipment is the exercise's equipment
      out.push({ id: e.id, key: coreKey(t.core), core: t.core, equip: e.equipment, exact: i >= 0 })
    })
  }
  INDEX = out
  return out
}
const byId = (id: string): Exercise => EXERCISES.find((e) => e.id === id)!

export type Match =
  | { kind: 'exact'; id: string; via: 'name' | 'nickname' }
  | { kind: 'close'; id: string; score: number; others: string[] }
  | { kind: 'none' }

function lev(a: string, b: string): number {
  const m = a.length, n = b.length
  if (!m) return n
  if (!n) return m
  let prev = Array.from({ length: n + 1 }, (_, j) => j)
  for (let i = 1; i <= m; i++) {
    const cur = [i]
    for (let j = 1; j <= n; j++) cur[j] = Math.min(prev[j] + 1, cur[j - 1] + 1, prev[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1))
    prev = cur
  }
  return prev[n]
}
const sameWord = (a: string, b: string) => a === b || (Math.min(a.length, b.length) >= 5 && lev(a, b) <= 1)

/** 0 to 1: how alike two tidied names are. Word overlap, forgiving of one-letter typos. */
export function similarity(a: string[], b: string[]): number {
  if (!a.length || !b.length) return 0
  const used = new Set<number>()
  let hit = 0
  for (const w of a) {
    const j = b.findIndex((x, k) => !used.has(k) && sameWord(w, x))
    if (j >= 0) { used.add(j); hit++ }
  }
  const dice = (2 * hit) / (a.length + b.length)
  const ka = coreKey(a), kb = coreKey(b)
  const edit = 1 - lev(ka, kb) / Math.max(ka.length, kb.length)
  return Math.max(dice, edit)
}

export const CLOSE_AT = 0.6

/** Which library exercise is this? `owned` helps pick between equal names with different equipment. */
export function matchExercise(raw: string, owned: Equipment[] = []): Match {
  const t = tidyName(raw)
  if (!t.core.length) return { kind: 'none' }
  const key = coreKey(t.core)
  const idx = index()
  const hits = idx.filter((e) => e.key === key && (!t.equip || e.equip === t.equip))
  if (hits.length) {
    const ids = [...new Set(hits.map((h) => h.id))]
    const pick = ids.find((id) => owned.includes(byId(id).equipment)) ?? ids.find((id) => byId(id).equipment === 'bodyweight') ?? ids[0]
    const viaName = tidyName(byId(pick).name)
    return { kind: 'exact', id: pick, via: coreKey(viaName.core) === key ? 'name' : 'nickname' }
  }
  // the name matches but with other equipment (e.g. "cable squat"): not exact, so ask
  const scored = new Map<string, number>()
  for (const e of idx) {
    let s = similarity(t.core, e.core)
    if (t.equip && e.equip !== t.equip) s -= 0.15
    if (s > (scored.get(e.id) ?? 0)) scored.set(e.id, s)
  }
  const ranked = [...scored.entries()].sort((a, b) => b[1] - a[1])
  const [bestId, best] = ranked[0] ?? ['', 0]
  if (best >= CLOSE_AT) return { kind: 'close', id: bestId, score: Math.round(best * 100) / 100, others: ranked.slice(1, 4).filter(([, s]) => s >= CLOSE_AT - 0.1).map(([id]) => id) }
  return { kind: 'none' }
}

/** A readable name for an exercise of the user's own: the tidied name in sentence case. */
export function ownName(raw: string): string {
  const base = String(raw ?? '').replace(/[(\[{][^)\]}]*[)\]}]/g, ' ').replace(/\s+/g, ' ').trim()
  const s = base.length > 60 ? base.slice(0, 60).trim() : base
  return s ? s[0].toUpperCase() + s.slice(1) : 'My exercise'
}
/** Stable id for a user's own exercise. */
export function ownId(raw: string): string {
  const t = tidyName(raw)
  const slug = [...t.core, t.equip ?? ''].filter(Boolean).join('-').slice(0, 50) || 'exercise'
  return `own:${slug}`
}
/** Equipment guess for a user's own exercise, from words in its name. */
export const ownEquipment = (raw: string): Equipment => tidyName(raw).equip ?? 'bodyweight'

export function makeOwnExercise(raw: string): Exercise {
  return {
    id: ownId(raw), name: ownName(raw), pattern: 'core', equipment: ownEquipment(raw), region: 'upper', primary: [], secondary: [],
    big: false, simple: true, avoid: [], startPct: 0, steps: [], tips: [], custom: true,
  }
}
