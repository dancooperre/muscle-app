import { SCALE_NUMBERS, type ScaleId, type ScaleNumber } from '../data/scale'
import { bmr } from './nutrition'
import type { Series } from './spans'
import { weekAvg, type Daily } from './trend'
import { cleanDaily } from './tuning'
import type { Profile, Units } from './types'
import { fmtWeight, readWeight, showWeight, weightUnit } from './units'

/** What a scale says besides weight, by number and then by day. Nothing in the plan ever reads this. */
export type ScaleLog = Partial<Record<ScaleId, Daily>>
type Who = Pick<Profile, 'sex' | 'age' | 'heightCm'>
const round1 = (n: number) => Math.round(n * 10) / 10
export const scaleNumber = (id: ScaleId): ScaleNumber => SCALE_NUMBERS.find((x) => x.id === id)!

/** Under 18 only what fits a growing body, and no calories for people who hide them. */
export const numbersFor = (age: number, hideKcal = false): ScaleNumber[] => SCALE_NUMBERS.filter((x) => !(x.adult && age < 18) && !(hideKcal && x.unit === 'kcal'))

export const unitOf = (x: ScaleNumber, u: Units): string => (x.unit === 'mass' ? weightUnit(u) : x.unit)
/** A saved number (or a change of it) the way people see it. */
export const showNumber = (x: ScaleNumber, v: number, u: Units): number => (x.unit === 'mass' ? showWeight(v, u) : x.unit === 'kcal' || x.unit === 'years' ? Math.round(v) : round1(v))
export const fmtNumber = (x: ScaleNumber, v: number, u: Units): string => `${showNumber(x, v, u)}${x.unit === '%' ? '%' : unitOf(x, u) ? ` ${unitOf(x, u)}` : ''}`

/** The unit it is typed in: its own, or the other one (`flip`) for scales that show a part as a weight, or the other way around. */
export const typedUnit = (x: ScaleNumber, u: Units, flip: boolean): string => (flip ? (x.unit === '%' ? weightUnit(u) : '%') : unitOf(x, u))
export type Read = { ok: true; v: number } | { ok: false; why: string }
/** What they typed, as we save it. With the other unit the weight of that day is needed. */
export function readTyped(x: ScaleNumber, text: string, u: Units, flip = false, kg?: number): Read {
  const n = Number(text.trim().replace(',', '.'))
  if (!text.trim() || !Number.isFinite(n)) return { ok: false, why: 'Type a number.' }
  if (flip && !kg) return { ok: false, why: `Fill in your weight too, or use ${unitOf(x, u)}.` }
  const v = flip ? (x.unit === '%' ? (readWeight(n, u) / kg!) * 100 : (n / 100) * kg!) : x.unit === 'mass' ? readWeight(n, u) : n
  if (x.unit === 'mass' && kg && v >= kg) return { ok: false, why: 'This is more than your weight.' }
  if (v < x.lo || v > x.hi) return { ok: false, why: 'This does not look right. Check the number and the unit.' }
  return { ok: true, v: Math.round(v * 100) / 100 }
}

/** The newest weight up to that day. */
export const weightOn = (weights: Daily, date: string): number | undefined => { const d = Object.keys(weights).filter((k) => k <= date).sort().pop(); return d === undefined ? undefined : weights[d] }

/** Every number there is for it. BMI is worked out from each weigh-in of an adult, and what they typed goes first. */
export function readingsOf(id: ScaleId, log: ScaleLog, weights: Daily, p: Who): Daily {
  if (id !== 'bmi' || p.age < 20 || !p.heightCm) return log[id] ?? {}
  const m2 = (p.heightCm / 100) ** 2
  return { ...Object.fromEntries(Object.entries(weights).map(([d, kg]) => [d, Math.round((kg / m2) * 100) / 100])), ...log.bmi }
}
/** One reading can be far off, so what counts is the average of the 7 days up to the newest one. */
export function steadySeries(w: Daily): Series {
  const days = Object.keys(w).sort()
  return { days, at: (date) => { const d = days.filter((k) => k <= date).pop(); return d === undefined ? undefined : weekAvg(w, d)!.kg } }
}

type Range = [lo: number, hi: number]
const AGES: [from: number, to: number][] = [[20, 39], [40, 59], [60, 79]]
const FAT: Record<'male' | 'female', Range[]> = { female: [[21, 33], [23, 34], [24, 36]], male: [[8, 20], [11, 22], [13, 25]] }
/** part of body weight, as Withings counts it */
const MUSCLE: Record<'male' | 'female', Range[]> = { female: [[63, 75.5], [62, 73.5], [60, 72.5]], male: [[75, 89], [73, 86], [70, 84]] }
/**
 * What is common for adults of their age and sex, in one line, or nothing when we have no source for it.
 * Never a goal, and never anything under 18: a growing body has no number to aim for.
 */
export function typicalFor(id: ScaleId, p: Who, u: Units, kg?: number): string | undefined {
  if (p.age < 18) return undefined
  const k = AGES.findIndex(([a, b]) => p.age >= a && p.age <= b), who = p.sex === 'female' ? 'women' : 'men', by = k < 0 ? '' : `${who} aged ${AGES[k][0]} to ${AGES[k][1]}`
  if (id === 'fat') return k < 0 ? undefined : `Common for ${by}: ${FAT[p.sex][k].join(' to ')}%.`
  if (id === 'muscle') return k < 0 ? undefined : `Common for ${by}: ${MUSCLE[p.sex][k].join(' to ')}% of body weight${kg ? `, which is ${MUSCLE[p.sex][k].map((x) => Math.round(showWeight((x / 100) * kg, u))).join(' to ')} ${weightUnit(u)} at your weight` : ''}.`
  if (id === 'bmi') return p.age < 20 ? undefined : 'The CDC calls 18.5 to 24.9 healthy for adults. Lifters are often above it because muscle is heavy.'
  if (id === 'visceral') return 'On scales that count from 1 to 59, such as Tanita, 1 to 12 is healthy.'
  if (id === 'water') return `Common for ${who}: ${p.sex === 'female' ? '45 to 60' : '50 to 65'}%. People who train a lot are often a little higher.`
  if (id === 'bone') {
    if (!kg) return undefined
    const avg = p.sex === 'female' ? (kg < 50 ? 1.95 : kg <= 75 ? 2.4 : 2.95) : kg < 65 ? 2.65 : kg <= 95 ? 3.29 : 3.69
    return `The average for ${who} around your weight is ${fmtWeight(avg, u)}.`
  }
  if (id === 'bmr') return kg && p.heightCm ? `Our own formula gives about ${(Math.round(bmr(p.sex, kg, p.heightCm, p.age) / 10) * 10).toLocaleString('en-US')} kcal for you.` : undefined
  return undefined
}

export const cleanScale = (v: unknown): ScaleLog => Object.fromEntries(SCALE_NUMBERS.flatMap(({ id, lo, hi }) => { const d = cleanDaily(typeof v === 'object' && v !== null ? (v as Record<string, unknown>)[id] : undefined, lo, hi); return Object.keys(d).length ? [[id, d]] : [] }))
