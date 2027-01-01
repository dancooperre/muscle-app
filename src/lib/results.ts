import { FOR_SPORT, TESTS, testOf, usualFor, type SportTest, type TestId, type Usual } from '../data/tests'
import { isDay, daysTo, type Behind } from './season'
import { positionOf, type Lead, type SportPick } from './sportplan'
import type { Profile, Units } from './types'
import { cmToIn, inToCm } from './units'

/** Results of sport tests, such as a 40-yard dash. They stay on the phone and are only compared with the person's own, or with a study that names who it tested. */
export interface Result { /** YYYY-MM-DD */ d: string; /** seconds, cm or meters */ v: number; /** timed by hand */ hand?: boolean }
export type Results = Partial<Record<TestId, Result[]>>

export function cleanResults(v: unknown): Results {
  if (typeof v !== 'object' || v === null) return {}
  return Object.fromEntries(TESTS.flatMap((t) => {
    const l = (v as Record<string, unknown>)[t.id]
    const ok = (Array.isArray(l) ? l : []).flatMap((x: unknown): Result[] => {
      const r = (x ?? {}) as Record<string, unknown>
      return isDay(r.d) && typeof r.v === 'number' && r.v >= t.range[0] && r.v <= t.range[1] ? [{ d: r.d, v: r.v, ...(r.hand === true ? { hand: true } : {}) }] : []
    })
    return ok.length ? [[t.id, ok.slice(-200)]] : []
  }))
}
/** One result a day for each way of timing. A second one that day takes its place. */
export const addResult = (all: Results, id: TestId, r: Result): Results => ({ ...all, [id]: [...(all[id] ?? []).filter((x) => x.d !== r.d || !!x.hand !== !!r.hand), r].sort((a, b) => a.d.localeCompare(b.d)) })
export const dropResult = (all: Results, id: TestId, r: Result): Results => {
  const left = (all[id] ?? []).filter((x) => x !== r), out = { ...all, [id]: left }
  if (!left.length) delete out[id]
  return out
}

/** "4.85", "4,85", "6:30" or inches. Undefined when it can not be right. */
export function readResult(t: SportTest, text: string, units: Units): number | undefined {
  const s = text.trim().replace(',', '.'), m = /^(\d{1,2}):([0-5]\d(?:\.\d+)?)$/.exec(s)
  const n = (t.unit === 'time' || t.unit === 'sec') && m ? Number(m[1]) * 60 + Number(m[2]) : t.unit === 'time' ? NaN : /^\d+(\.\d+)?$/.test(s) ? Number(s) : NaN
  if (t.unit === 'reps' && !Number.isInteger(n)) return undefined
  const v = Math.round((t.unit === 'cm' && units === 'imperial' ? inToCm(n) : n) * 100) / 100
  return v >= t.range[0] && v <= t.range[1] ? v : undefined
}
export function showResult(t: SportTest, v: number, units: Units): string {
  if (t.unit === 'sec') { const c = Math.round(v * 100); return c < 6000 ? `${(c / 100).toFixed(2)} s` : `${Math.floor(c / 6000)}:${((c % 6000) / 100).toFixed(2).padStart(5, '0')}` }
  if (t.unit === 'time') { const s = Math.round(v); return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}` }
  if (t.unit === 'm') return `${Math.round(v)} m`
  if (t.unit === 'reps') return `${Math.round(v)}`
  return units === 'imperial' ? `${Math.round(cmToIn(v) * 2) / 2} in` : `${Math.round(v)} cm`
}
export const example = (t: SportTest, units: Units): string => (typeof t.eg === 'string' ? t.eg : t.eg[units === 'imperial' ? 0 : 1])
/** "stopwatch" or "lasers", to say next to every time. */
export const timedBy = (t: SportTest, r: Result): string | undefined => (t.timed ? (r.hand ? 'stopwatch' : 'lasers') : undefined)

const better = (t: SportTest, a: number, b: number) => (t.low ? a < b : a > b)
/** Differences this small are only the timing (Mann and others, 2015). Known for the 40-yard dash. */
const NOISE = { hand: 0.14, laser: 0.12 }
export interface Standing { last: Result; best: Result; /** first result that was timed the same way */ first?: Result; /** better, worse or too close to tell, against the first one */ change?: 'better' | 'worse' | 'same' }
export function standing(id: TestId, list: Result[] | undefined): Standing | undefined {
  if (!list?.length) return undefined
  const t = testOf(id), last = list[list.length - 1], same = list.filter((x) => t.hand === 0 || !!x.hand === !!last.hand)
  const best = same.reduce((a, b) => (better(t, b.v, a.v) ? b : a)), first = same.length > 1 ? same[0] : undefined
  const close = id === 'dash40' ? (last.hand ? NOISE.hand : NOISE.laser) : 0
  return { last, best, ...(first ? { first, change: Math.abs(last.v - first.v) <= close + 1e-9 ? 'same' as const : better(t, last.v, first.v) ? 'better' as const : 'worse' as const } : {}) }
}

type P = Partial<Profile>
export interface Compared { usual: Usual; /** their result the way the others were timed */ v: number; /** older: the others were grown and this person is not, so it is only something to look ahead to */ level: 'there' | 'below' | 'older' }
/** Next to people of the same sport and sex. From 14. A stopwatch reads too fast, so the known difference is added first. */
export function compared(p: P, id: TestId, r: Result | undefined): Compared | undefined {
  const x = positionOf(p.sport), age = p.age ?? 0
  if (!r || !x || (p.sex !== 'male' && p.sex !== 'female')) return undefined
  const t = testOf(id), usual = usualFor({ sport: x.sport.id, pos: x.pos.like ?? x.pos.id, near: !!x.pos.like, sex: p.sex, age, long: x.pos.needs.stamina === 3 }, id)
  if (!usual || (t.timed && (usual.hand ? !r.hand : r.hand && t.hand === undefined))) return undefined
  const v = r.hand && !usual.hand ? Math.round((r.v + (t.hand ?? 0)) * 100) / 100 : r.v
  return { usual, v, level: v === usual.v || better(t, v, usual.v) ? 'there' : usual.grown && age < 18 ? 'older' : 'below' }
}
const eachCompared = (p: P, all: Results) => TESTS.flatMap((t) => { const r = all[t.id]?.at(-1), c = compared(p, t.id, r); return r && c ? [{ t, r, c }] : [] })

export interface Advice { lead: Lead; /** the results it comes from */ from: { t: SportTest; r: Result; c: Compared }[] }
/**
 * What their times say to put first. Behind in speed or stamina: that, when their position needs it. Not behind: room for muscle.
 * 1% in a sprint is about as much as 3% in a long run, so gaps are weighed that way when both are behind.
 */
export function adviceOf(p: P, all: Results): Advice | undefined {
  const x = positionOf(p.sport), from = eachCompared(p, all).filter((y) => y.t.need !== 'power' && y.c.level !== 'older')
  if (!x || !from.length || (p.age ?? 0) < 14) return undefined
  const gap = (need: 'speed' | 'stamina') => Math.max(0, ...from.filter((y) => y.t.need === need && y.c.level === 'below').map((y) => (Math.abs(y.c.v - y.c.usual.v) / y.c.usual.v) * (x.pos.needs[need] ?? 0) * (need === 'speed' ? 3 : 1)))
  const fast = gap('speed'), long = gap('stamina')
  return { lead: !fast && !long ? 'muscle' : fast >= long ? 'speed' : 'stamina', from }
}
/** What to train a little more. Their own choice wins, then what their newest results say. */
export function behindOf(p: P, all: Results): Behind {
  const lead = p.sport?.lead
  if (lead) return new Set(lead === 'speed' ? ['speed', 'power'] : lead === 'stamina' ? ['stamina'] : [])
  return new Set(eachCompared(p, all).filter((y) => y.c.level === 'below').map((y) => y.t.need).filter((n) => n !== 'strength' && n !== 'control'))
}

/** Sprints only: 1 to 3% faster is what 8 to 12 good weeks can do. Athletes in studies got about 3% faster on average. */
export function aimFor(id: TestId, best: Result | undefined): [number, number] | undefined {
  if (!best || !testOf(id).timed || testOf(id).need !== 'speed') return undefined
  const r = (x: number) => Math.round(best.v * x * 100) / 100
  return [r(0.97), r(0.99)]
}
export const RETEST_DAYS = 42
export const retestDue = (r: Result | undefined, today: string): boolean => !!r && daysTo(r.d, today) >= RETEST_DAYS
/** The tests for their sport first, then the others they have a result for. */
export const testsFor = (sport: SportPick | null | undefined, all: Results): TestId[] => [...new Set([...(FOR_SPORT[`${sport?.id}:${sport?.pos}`] ?? FOR_SPORT[`${sport?.id}:${positionOf(sport)?.pos.like}`] ?? FOR_SPORT[sport?.id ?? 'other'] ?? FOR_SPORT.other), ...TESTS.map((t) => t.id).filter((id) => all[id])])]
