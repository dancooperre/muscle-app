import { EXERCISES, getExercise, needsOf, type Exercise } from '../data/exercises'
import { GEAR_NAME } from '../data/gear'
import { partOf } from '../data/parts'
import { GYM_GEAR, equipmentFrom } from './equipment'
import type { Loadout } from './loading'
import { MUSCLE_TABS, caution, findExercises, ranked } from './picker'
import type { GenProfile } from './program'
import type { Equipment } from './types'

/** The filters of the exercise library. They live in the address, so Back brings the same list again. */
export interface Browse { q: string; muscle?: string; part?: string; kit?: Equipment; skill?: Skill; mine?: boolean }
export type Skill = 'easy' | 'practice'
export const SKILL: Record<Skill, string> = { easy: 'Easy to learn', practice: 'Takes practice' }
export const skillOf = (e: Exercise): Skill => (e.simple ? 'easy' : 'practice')
export const KIT: { id: Equipment; label: string }[] = [
  { id: 'bodyweight', label: 'No weights' }, { id: 'dumbbells', label: 'Dumbbells' }, { id: 'barbell', label: 'Barbell' }, { id: 'machines', label: 'Machines' },
  { id: 'cables', label: 'Cables' }, { id: 'kettlebells', label: 'Kettlebells' }, { id: 'bands', label: 'Resistance bands' }, { id: 'pullup', label: 'Pull-up bar' },
]

/** Someone who has not finished the quiz can look around too: they see everything a gym has. */
export const VISITOR: GenProfile = { sex: 'male', weightKg: 75, level: 'beginner', equipment: equipmentFrom(GYM_GEAR), gear: GYM_GEAR, injuries: [], sessionMins: 45 }
export const VISITOR_LOADOUT: Loadout = { units: 'metric', platesKg: [20, 15, 10, 5, 2.5, 1.25], dumbbellsKg: [5, 10, 15, 20, 25, 30], kettlebellsKg: [8, 12, 16, 20, 24] }

/** The parts of a muscle that have exercises of their own, such as upper chest. Nothing to pick from when there is only one. */
export function partsOf(muscle: string | undefined): string[] {
  const m = MUSCLE_TABS.find((t) => t.id === muscle)?.muscles ?? []
  const parts = [...new Set(EXERCISES.filter((e) => m.includes(e.primary[0])).map((e) => partOf(e)!))]
  return parts.length > 1 ? parts : []
}

/** The library as groups, best for this person first inside each. A search gives one list, best match first. */
export function browse(f: Browse, p: GenProfile, loadout: Loadout): { label?: string; list: Exercise[] }[] {
  const ok = (e: Exercise) => (!f.part || partOf(e) === f.part) && (!f.kit || e.equipment === f.kit) && (!f.skill || skillOf(e) === f.skill) && (!f.mine || !caution(e, p, loadout))
  if (f.q.trim()) {
    const inMuscle = f.muscle ? new Set(ranked(f.muscle, p, loadout).map((e) => e.id)) : undefined
    const list = findExercises(f.q, p, loadout).filter((e) => ok(e) && (!inMuscle || inMuscle.has(e.id)))
    return list.length ? [{ list }] : []
  }
  return MUSCLE_TABS.filter((t) => !f.muscle || t.id === f.muscle).map((t) => ({ label: t.label, list: ranked(t.id, p, loadout).filter(ok) })).filter((g) => g.list.length)
}

export function readBrowse(q: URLSearchParams): Browse {
  const muscle = MUSCLE_TABS.find((t) => t.id === q.get('muscle'))?.id, part = q.get('part') ?? undefined
  return {
    q: q.get('q') ?? '', muscle, part: part && partsOf(muscle).includes(part) ? part : undefined, kit: KIT.find((k) => k.id === q.get('kit'))?.id,
    skill: (Object.keys(SKILL) as Skill[]).find((k) => k === q.get('skill')), mine: q.get('mine') === '1',
  }
}
export function writeBrowse(f: Browse): Record<string, string> {
  return Object.fromEntries(Object.entries({ ...f, mine: f.mine ? '1' : '' }).filter((x): x is [string, string] => !!x[1]))
}
/** "Dumbbells, flat bench" */
export function gearText(e: Pick<Exercise, 'id' | 'equipment'>): string {
  const t = needsOf(e).map((n) => (Array.isArray(n) ? n.map((g) => GEAR_NAME[g].toLowerCase()).join(' or ') : GEAR_NAME[n].toLowerCase())).join(', ')
  return t ? t[0].toUpperCase() + t.slice(1) : 'Nothing'
}
/** Other exercises for the same part, or the same muscle when there are few. */
export function like(id: string, p: GenProfile, loadout: Loadout): Exercise[] {
  const me = getExercise(id), tab = MUSCLE_TABS.find((t) => t.muscles.includes(me.primary[0]))
  const all = tab ? ranked(tab.id, p, loadout).filter((e) => e.id !== id) : []
  return [...all.filter((e) => partOf(e) === partOf(me)), ...all.filter((e) => partOf(e) !== partOf(me))].slice(0, 4)
}
/** One good exercise for each muscle that is not in their plan yet. Only what they can do now, and never one the app does not plan by itself. */
export function ideasFor(p: GenProfile, loadout: Loadout, planned: readonly string[]): Exercise[] {
  return MUSCLE_TABS.flatMap((t) => ranked(t.id, p, loadout).filter((e) => !e.extra && !planned.includes(e.id) && !caution(e, p, loadout)).slice(0, 1))
}
