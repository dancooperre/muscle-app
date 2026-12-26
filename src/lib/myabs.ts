import { ABS_MOVES, type AbsHard } from '../data/abs'
import { getExercise } from '../data/exercises'
import { fitMove, topHard } from './abs'
import { usable, type GenProfile } from './program'
import type { Profile } from './types'

/**
 * Ab workouts people put together or changed, named and kept (Dan, December 26, 2026: "change what they do like workouts
 * or make a custom one"). Only the moves and their order: rounds, rest and pace are the same as for every quick ab workout.
 */
export interface MyAbs { id: string; name: string; moves: string[]; /** when it was last saved */ at: number }
/** What they are putting together. `id` is the saved one it will change, `base` the workout it started from. */
export interface AbsDraft { id?: string; base?: string; name: string; moves: string[]; /** the moves it started with */ was: string[] }
export const ABS_NAME_MAX = 40
/** 15 moves with 3 rounds is already half an hour or more. */
export const MOST_MOVES = 15
const MAX_SAVED = 500

type Body = Pick<GenProfile, 'equipment' | 'gear' | 'injuries'>
const same = (a: string, b: string) => a.trim().toLowerCase() === b.trim().toLowerCase()
export const absNameTaken = (l: readonly MyAbs[], name: string, except?: string): boolean => l.some((w) => w.id !== except && same(w.name, name))
export const newAbsId = (): string => `abs${Date.now().toString(36)}${Math.random().toString(36).slice(2, 6)}`

/** Their own picks stay as they are. Only a move that is not for their age becomes an easier one. */
export function ownMoves(moves: readonly string[], p: Pick<Profile, 'age'>): string[] {
  const top = topHard(p), any: Body = { equipment: [], gear: [], injuries: [] }
  return [...new Set(moves.flatMap((id) => (ABS_MOVES[id] ? fitMove(id, top, any) ?? [] : [])))]
}
/** Why we would not pick this move for them. They still can. */
export function absCaution(id: string, body: Body): string | undefined {
  const spots = getExercise(id).avoid.filter((a) => body.injuries.includes(a))
  return spots.length ? `Can bother a sore ${spots.join(' or ')}` : undefined
}
/** Every move for their age, the ones that fit them first. For a swap: the same kind leads, and standing stays standing. */
export function movesToPick(p: Pick<Profile, 'age'>, hard: AbsHard, body: Body, instead?: string): string[] {
  const m = instead ? ABS_MOVES[instead] : undefined, standing = (id: string) => /^Stand/.test(getExercise(id).steps[0])
  const points = (id: string) => (usable(getExercise(id), body) ? 0 : -100) + (ABS_MOVES[id].hard <= hard ? 0 : -10) + (m && ABS_MOVES[id].kind === m.kind ? 5 : 0) + (m && instead && standing(id) === standing(instead) ? 6 : 0) + (m?.easy === id ? 2 : 0) + (m && ABS_MOVES[id].hard === m.hard ? 1 : 0)
  return Object.keys(ABS_MOVES).filter((id) => ABS_MOVES[id].hard <= topHard(p) && id !== instead).map((id, i) => ({ id, i, n: points(id) })).sort((a, b) => b.n - a.n || a.i - b.i).map((x) => x.id)
}
export const moveBy = (moves: readonly string[], i: number, by: 1 | -1): string[] => { const out = [...moves], j = i + by; if (j < 0 || j >= out.length) return out; [out[i], out[j]] = [out[j], out[i]]; return out }
export const swapMove = (moves: readonly string[], i: number, id: string): string[] => (moves.includes(id) ? [...moves] : moves.map((x, k) => (k === i ? id : x)))
export const addMoves = (moves: readonly string[], ids: readonly string[]): string[] => [...new Set([...moves, ...ids])].slice(0, MOST_MOVES)
/** Is there anything they would lose? */
export const absTouched = (d: AbsDraft, l: readonly MyAbs[]): boolean => d.moves.join() !== d.was.join() || d.name.trim() !== (l.find((w) => w.id === d.id)?.name ?? '')
/** Saved under its name. The same id changes that one, no id makes a new one. */
export function saveAbs(l: readonly MyAbs[], d: AbsDraft, now: number, id = newAbsId()): MyAbs[] {
  const w: MyAbs = { id: d.id ?? id, name: d.name.trim().slice(0, ABS_NAME_MAX), moves: d.moves, at: now }
  return l.some((x) => x.id === w.id) ? l.map((x) => (x.id === w.id ? w : x)) : [w, ...l]
}

// ---- saved -------------------------------------------------------------------------------------------------
const isObj = (v: unknown): v is Record<string, unknown> => typeof v === 'object' && v !== null && !Array.isArray(v)
const cleanMoves = (v: unknown): string[] => (Array.isArray(v) ? [...new Set(v.filter((x): x is string => typeof x === 'string' && Object.hasOwn(ABS_MOVES, x)))].slice(0, MOST_MOVES) : [])
const text = (v: unknown) => (typeof v === 'string' ? v.slice(0, ABS_NAME_MAX) : '')
export function cleanMyAbs(v: unknown): MyAbs[] {
  if (!Array.isArray(v)) return []
  const seen = new Set<string>()
  return v.slice(0, MAX_SAVED).flatMap((x): MyAbs[] => {
    if (!isObj(x) || typeof x.id !== 'string' || !x.id || seen.has(x.id)) return []
    const name = text(x.name).trim(), moves = cleanMoves(x.moves)
    if (!name || !moves.length) return []
    seen.add(x.id)
    return [{ id: x.id.slice(0, 40), name, moves, at: typeof x.at === 'number' && Number.isFinite(x.at) && x.at > 0 ? x.at : 1 }]
  })
}
export function cleanAbsDraft(v: unknown): AbsDraft | undefined {
  if (!isObj(v) || !Array.isArray(v.moves)) return undefined
  return { ...(typeof v.id === 'string' && v.id ? { id: v.id.slice(0, 40) } : {}), ...(typeof v.base === 'string' ? { base: text(v.base) } : {}), name: text(v.name), moves: cleanMoves(v.moves), was: cleanMoves(v.was) }
}
