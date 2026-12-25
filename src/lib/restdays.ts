import { getExercise, type Muscle, type Pattern } from '../data/exercises'
import type { Focus } from './plan'

/** Rough muscle groups, used to keep the same muscles off two days in a row. */
export type Group = 'push' | 'pull' | 'legs'
const PUSH: Pattern[] = ['hPush', 'incPush', 'fly', 'vPush', 'sideDelt', 'triceps']
const PULL: Pattern[] = ['vPull', 'hPull', 'rearDelt', 'biceps', 'traps']
const MUSCLE_GROUP: Partial<Record<Muscle, Group>> = {
  chest: 'push', shoulders: 'push', triceps: 'push', lats: 'pull', 'upper back': 'pull', 'rear delts': 'pull', biceps: 'pull', forearms: 'pull', traps: 'pull',
  quads: 'legs', hamstrings: 'legs', glutes: 'legs', 'inner thighs': 'legs', calves: 'legs',
}
export const groupsOfFocus = (f: Focus | 'Rest'): Group[] =>
  f === 'Rest' ? [] : f === 'Full body' ? ['push', 'pull', 'legs'] : f === 'Upper' ? ['push', 'pull'] : f === 'Push' ? ['push'] : f === 'Pull' ? ['pull'] : ['legs']
export const groupsOfMuscles = (m: Muscle[]): Group[] => [...new Set(m.map((x) => MUSCLE_GROUP[x]).filter((g): g is Group => !!g))]
export function groupsOfExercises(ids: string[]): Group[] {
  const out = new Set<Group>()
  for (const id of ids) {
    const e = getExercise(id)
    if (e.custom || e.pattern === 'core') continue
    out.add(PUSH.includes(e.pattern) ? 'push' : PULL.includes(e.pattern) ? 'pull' : 'legs')
  }
  return [...out]
}
export const overlap = (a: readonly Group[], b: readonly Group[]): boolean => a.some((g) => b.includes(g))

/** One training day of the week: which of the week's workouts (by position) land on it. More than one means they were joined. */
export interface Slot { day: number; src: number[] }
/** What to do when there are fewer open days than workouts. */
export type ShortMode = 'fit' | 'first'
/** Rest days for one week, saved with the week. Slots remember exactly where each workout went. */
export interface RestChoice { blocked: number[]; mode?: ShortMode; slots?: Slot[]; /** how many workouts the slots were made for */ n?: number }

export interface PlaceInput {
  /** muscle groups of each workout, in order */
  work: Group[][]
  /** where each one normally falls */
  base: number[]
  blocked: readonly number[]
  mode?: ShortMode
  /** changing the middle of a week: days before this one stay as they are */
  from?: number
  current?: Slot[]
}
export interface Placed { slots: Slot[]; /** the same muscles land on two days in a row */ clash: boolean; /** workouts that did not get a day of their own */ short: number }

function combos(list: number[], k: number): number[][] {
  if (k === 0) return [[]]
  return list.flatMap((x, i) => combos(list.slice(i + 1), k - 1).map((r) => [x, ...r]))
}

/** Put the week's workouts on the open days: same order, the same muscles apart, and as close to the usual days as possible. */
export function placeWorkouts(i: PlaceInput): Placed {
  const from = i.from ?? 0
  const kept = (i.current ?? i.base.map((day, k) => ({ day, src: [k] }))).filter((s) => s.day < from)
  const used = new Set(kept.flatMap((s) => s.src))
  const left = i.work.map((_, k) => k).filter((k) => !used.has(k))
  const open = [0, 1, 2, 3, 4, 5, 6].filter((d) => d >= from && !i.blocked.includes(d))
  let units = left.map((k) => [k])
  const short = Math.max(0, units.length - open.length)
  if (short > 0) {
    const k = open.length
    units = i.mode === 'first' ? units.slice(0, k)
      : Array.from({ length: k }, (_, g) => left.filter((_, j) => Math.floor((j * k) / left.length) === g))
  }
  const groups = (src: number[]) => [...new Set(src.flatMap((k) => i.work[k] ?? []))]
  const clashes = (slots: Slot[]) => slots.filter((a) => slots.some((b) => b.day === a.day + 1 && overlap(groups(a.src), groups(b.src)))).length
  // nothing they said gets in the way of the days they already have: leave the week alone
  const usual = i.current ?? i.base.map((day, k) => ({ day, src: [k] }))
  if (usual.length === i.work.length && usual.every((s) => s.src.length === 1 && (s.day < from || !i.blocked.includes(s.day)))) return { slots: usual, clash: clashes(usual) > 0, short: 0 }
  let best: Slot[] = kept
  let bestScore = Infinity
  for (const c of combos(open, units.length)) {
    const slots = [...kept, ...c.map((day, k) => ({ day, src: units[k] }))]
    let score = clashes(slots) * 50
    c.forEach((day, k) => {
      if (slots.some((s) => s.day === day - 1)) score += 2
      if (day === 6) score += 0.5
      score += Math.abs(day - (i.base[units[k][0]] ?? day)) * 0.3
    })
    if (score < bestScore) { bestScore = score; best = slots }
  }
  return { slots: best, clash: clashes(best) > 0, short }
}

/** Saved slots are only used while they still match the plan: same number of workouts, one per day. */
export const goodSlots = (r: RestChoice, n: number): boolean =>
  !!r.slots && r.n === n && new Set(r.slots.map((s) => s.day)).size === r.slots.length && r.slots.every((s) => s.day >= 0 && s.day < 7 && s.src.length > 0 && s.src.every((k) => k >= 0 && k < n))
