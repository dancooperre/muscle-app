import { AT_HOME, BUYABLE, BUYING, type BuyGuide } from '../data/buying'
import { EXERCISES, getExercise, needsOf } from '../data/exercises'
import { GEAR_NAME, type GearId, type Need } from '../data/gear'
import { hasGear } from './equipment'
import type { Units } from './types'
import { lbToKg } from './units'

/** What to buy (Dan, December 21, 2026). Everything here is plain advice: nothing is sold, and no link goes to a shop. */
const list = (n: Need): GearId[] => (Array.isArray(n) ? n : [n])

/** What someone would have to get for this exercise. When any one of a few will do, it is the first one we have advice for. */
export function lacks(exId: string, gear: readonly GearId[]): GearId[] {
  const e = getExercise(exId)
  if (e.custom) return []
  return needsOf(e).filter((n) => !hasGear(gear, [n])).map((n) => list(n).find((g) => BUYING[g]) ?? list(n)[0])
}
/** The same for a whole plan, the thing that most exercises wait for first. */
export function planLacks(exIds: readonly string[], gear: readonly GearId[]): { gear: GearId; exIds: string[] }[] {
  const by = new Map<GearId, string[]>()
  for (const id of new Set(exIds)) for (const g of lacks(id, gear)) by.set(g, [...(by.get(g) ?? []), id])
  return [...by].map(([g, ids]) => ({ gear: g, exIds: ids })).sort((a, b) => b.exIds.length - a.exIds.length)
}
/** How many more exercises they could do with it. `planned` leaves out the ones the app never puts in a plan by itself. */
export const opens = (g: GearId, gear: readonly GearId[], planned = false): number =>
  gear.includes(g) ? 0 : EXERCISES.filter((e) => !e.custom && !(planned && e.extra) && hasGear([...gear, g], needsOf(e)) && !hasGear(gear, needsOf(e))).length

/** What would help them most, worth its money first: a cheap thing goes before an expensive one that opens as much. */
export const helpsMost = (gear: readonly GearId[], n = 3): GearId[] =>
  BUYABLE.map((g) => ({ g, v: opens(g, gear, true) / (BUYING[g] as BuyGuide).cost })).filter((x) => x.v > 0).sort((a, b) => b.v - a.v).slice(0, n).map((x) => x.g)

/** Vests are for adults, so people under 18 never see one here. */
export const guideFor = (g: GearId, minor: boolean): BuyGuide | undefined => (minor && g === 'vest' ? undefined : BUYING[g])
/** For a big machine: what does the same job at home. */
export const atHome = (g: GearId): GearId[] => AT_HOME[g] ?? []
export const COST = ['', 'Costs little', 'Costs more', 'Costs a lot'] as const
export const nameOfGear = (g: GearId): string => (g === 'ez-bar' ? GEAR_NAME[g] : GEAR_NAME[g].toLowerCase())
/** "{lb:600}" and "{in:12-16}" in the texts, in the units they picked. Rounded, because these are rules of thumb. */
export function inUnits(text: string, u: Units): string {
  return text.replace(/\{(lb|in):(\d+)(?:-(\d+))?\}/g, (_, unit: string, a: string, b?: string) => {
    const f = (n: string) => (u === 'imperial' ? n : String(unit === 'lb' ? Math.round(lbToKg(Number(n))) : Math.round(Number(n) * 2.54)))
    return `${f(a)}${b ? ` to ${f(b)}` : ''} ${u === 'imperial' ? (unit === 'lb' ? 'lb' : 'inches') : unit === 'lb' ? 'kg' : 'cm'}`
  })
}
