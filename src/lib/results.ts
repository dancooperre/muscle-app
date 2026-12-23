import { FOR_SPORT, TESTS, testOf, usualFor, type SportTest, type TestId, type Usual } from '../data/tests'
import { isDay, daysTo, type Behind } from './season'
import type { SportPick } from './sportplan'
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
  const n = t.unit === 'time' && m ? Number(m[1]) * 60 + Number(m[2]) : t.unit === 'time' ? NaN : /^\d+(\.\d+)?$/.test(s) ? Number(s) : NaN
  const v = Math.round((t.unit === 'cm' && units === 'imperial' ? inToCm(n) : n) * 100) / 100
  return v >= t.range[0] && v <= t.range[1] ? v : undefined
}
export function showResult(t: SportTest, v: number, units: Units): string {
  if (t.unit === 'sec') return `${v.toFixed(2)} s`
  if (t.unit === 'time') { const s = Math.round(v); return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}` }
  if (t.unit === 'm') return `${Math.round(v)} m`
  return units === 'imperial' ? `${Math.round(cmToIn(v) * 2) / 2} in` : `${Math.round(v)} cm`
}
export const example = (t: SportTest, units: Units): string => ({ dash40: '5.10', dash60: '7.60', sprint10: '1.95', shuttle: '4.90', vertical: units === 'imperial' ? '22' : '56', broad: units === 'imperial' ? '84' : '213', mile: '7:30', yoyo: '1200' })[t.id]

const better = (t: SportTest, a: number, b: number) => (t.low ? a < b : a > b)
/** Differences this small are only the timing (Mann and others, 2015). Known for the 40-yard dash. */
const NOISE = { hand: 0.14, laser: 0.12 }
export interface Standing { last: Result; best: Result; /** first result that was timed the same way */ first?: Result; /** better, worse or too close to tell, against the first one */ change?: 'better' | 'worse' | 'same' }
export function standing(id: TestId, list: Result[] | undefined): Standing | undefined {
  if (!list?.length) return undefined
  const t = testOf(id), last = list[list.length - 1], same = list.filter((x) => !!x.hand === !!last.hand)
  const best = same.reduce((a, b) => (better(t, b.v, a.v) ? b : a)), first = same.length > 1 ? same[0] : undefined
  const close = id === 'dash40' ? (last.hand ? NOISE.hand : NOISE.laser) : 0
  return { last, best, ...(first ? { first, change: Math.abs(last.v - first.v) <= close + 1e-9 ? 'same' as const : better(t, last.v, first.v) ? 'better' as const : 'worse' as const } : {}) }
}

/** A stopwatch reads about a quarter of a second faster than an electronic timer over 40 yards. */
export const HAND_40 = 0.25
type P = Partial<Profile>
export interface Compared { usual: Usual; /** their result the way the study timed it */ v: number; /** older: the players were grown men and this person is not, so it is only something to look ahead to */ level: 'there' | 'below' | 'older' }
/** Next to players of the same position. From 14, and only for the sex that was tested. */
export function compared(p: P, id: TestId, r: Result | undefined): Compared | undefined {
  if (!r || !p.sport || p.sex !== 'male' || (p.age ?? 0) < 14) return undefined
  const usual = usualFor(p.sport.id, p.sport.pos, id)
  if (!usual || (r.hand && id !== 'dash40')) return undefined
  const v = r.hand ? r.v + HAND_40 : r.v
  return { usual, v, level: v === usual.v || better(testOf(id), v, usual.v) ? 'there' : (p.age ?? 0) < 18 && usual.from === 'lockie' ? 'older' : 'below' }
}
/** What to train a little more, from their newest results. */
export function behindOf(p: P, all: Results): Behind {
  return new Set(TESTS.filter((t) => compared(p, t.id, all[t.id]?.at(-1))?.level === 'below').map((t) => t.need))
}

/** Sprints only: 1 to 3% faster is what 8 to 12 good weeks can do. Athletes in studies got about 3% faster on average. */
export function aimFor(id: TestId, best: Result | undefined): [number, number] | undefined {
  if (!best || !['dash40', 'dash60', 'sprint10', 'shuttle'].includes(id)) return undefined
  const r = (x: number) => Math.round(best.v * x * 100) / 100
  return [r(0.97), r(0.99)]
}
export const RETEST_DAYS = 42
export const retestDue = (r: Result | undefined, today: string): boolean => !!r && daysTo(r.d, today) >= RETEST_DAYS
/** The tests for their sport first, then the others they have a result for. */
export const testsFor = (sport: SportPick | null | undefined, all: Results): TestId[] => [...new Set([...(FOR_SPORT[sport?.id ?? 'other'] ?? FOR_SPORT.other), ...TESTS.map((t) => t.id).filter((id) => all[id])])]
