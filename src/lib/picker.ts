import { EXERCISES, NICKNAMES, getExercise, needsOf, type Exercise, type Muscle } from '../data/exercises'
import { partOf } from '../data/parts'
import { gearOf, hasGear } from './equipment'
import { matchExercise } from './exmatch'
import type { Loadout } from './loading'
import type { Focus } from './plan'
import { alternatives, hasLoad, score, usable, type GenProfile, type PlannedExercise } from './program'
import type { Group } from './restdays'
import { bestFew, rotationCount } from './rotation'
import type { PickId } from './session'

// ---- three workouts to choose from ---------------------------------------------------------------------
export interface Recommendation { id: PickId; title: string; why: string; planned: PlannedExercise[] }
export const PICK_LABEL: Record<PickId, string> = { first: 'Recommended', second: '2nd pick', third: '3rd pick', own: 'Other' }

export interface RecommendCtx {
  gp: GenProfile
  mins: number
  rotate: boolean
  /** the sport and position the workouts are built for */
  sport?: string
  /** makes a workout for this day: `avoid` passes over exercises, `count` limits how many */
  make: (o: { count?: number; avoid?: ReadonlySet<string> }) => PlannedExercise[]
}
/** The best fit first, then the same muscles with other exercises, then a short one. Never the same workout twice. */
export function recommend(c: RecommendCtx): Recommendation[] {
  const out: Recommendation[] = []
  const same = (a: PlannedExercise[]) => out.some((r) => r.planned.length === a.length && r.planned.every((x) => a.some((y) => y.exId === x.exId)))
  const add = (title: string, why: string, planned: PlannedExercise[]) => { if (planned.length && !same(planned)) out.push({ id: (['first', 'second', 'third'] as const)[out.length], title, why, planned }) }
  const count = c.rotate ? rotationCount(c.mins, c.gp.level) : undefined
  const first = c.make({ count })
  const ids = (l: PlannedExercise[]) => l.map((x) => x.exId)
  add('Best fit for today', c.sport ? `Built for ${c.sport}: the big lifts, then what that needs most. It also fits your level, equipment, sore spots and time.` : 'Picked for your level, your equipment, your sore spots and the time you have.', first)
  const other = c.make({ count, avoid: new Set(ids(first)) })
  add('Same muscles, other exercises', 'Works the same muscles from other angles. Good when a machine is taken or you want a change.', other)
  if (c.mins > 30) add('Short on time', 'Four exercises that keep the most important lifts.', bestFew(first, 4))
  else add('Another mix', 'A third way to train the same muscles.', c.make({ count, avoid: new Set([...ids(first), ...ids(other)]) }))
  return out
}
/** The kind of day someone's own plan has, so the app can suggest another workout for it. */
export function focusOfGroups(g: readonly Group[]): Focus {
  const has = (x: Group) => g.includes(x)
  if (has('legs')) return has('push') || has('pull') ? 'Full body' : 'Legs'
  return has('push') && has('pull') ? 'Upper' : has('push') ? 'Push' : has('pull') ? 'Pull' : 'Full body'
}

// ---- the checklist of every exercise ----------------------------------------------------------------------
export const MUSCLE_TABS: { id: string; label: string; muscles: Muscle[] }[] = [
  { id: 'chest', label: 'Chest', muscles: ['chest'] },
  { id: 'back', label: 'Back', muscles: ['lats', 'upper back', 'traps'] },
  { id: 'shoulders', label: 'Shoulders', muscles: ['shoulders', 'rear delts'] },
  { id: 'triceps', label: 'Triceps', muscles: ['triceps'] },
  { id: 'biceps', label: 'Biceps', muscles: ['biceps', 'forearms'] },
  { id: 'quads', label: 'Quads', muscles: ['quads', 'inner thighs'] },
  { id: 'hamstrings', label: 'Hamstrings', muscles: ['hamstrings'] },
  { id: 'glutes', label: 'Glutes', muscles: ['glutes'] },
  { id: 'calves', label: 'Calves', muscles: ['calves'] },
  { id: 'core', label: 'Core', muscles: ['core'] },
]
/** Kettlebells have a place of their own next to the muscles, so a complex is easy to put together (Dan, December 23, 2026). */
export const KETTLEBELL = { id: 'kettlebell', label: 'Kettlebell' }
export const FINDER_TABS: { id: string; label: string }[] = [...MUSCLE_TABS, KETTLEBELL]
export const tabOf = (exId: string): string | undefined => { const m = getExercise(exId).primary[0]; return MUSCLE_TABS.find((t) => t.muscles.includes(m))?.id }

/** Why the app would not pick this one itself. The person can still add it. */
export function caution(e: Exercise, p: GenProfile, loadout: Loadout): string | undefined {
  if (!hasGear(gearOf(p), needsOf(e)) || !hasLoad(e, { loadout })) return 'Not in your equipment'
  const sore = e.avoid.filter((a) => p.injuries.includes(a))
  return sore.length ? `Can bother a sore ${sore.join(' or ')}` : undefined
}
/** Every exercise for a muscle, best for this person first. */
export function ranked(tab: string, p: GenProfile, loadout: Loadout): Exercise[] {
  const muscles = MUSCLE_TABS.find((t) => t.id === tab)?.muscles ?? []
  const points = (e: Exercise) => score(e, { big: true }, p) + (caution(e, p, loadout) ? -100 : 0)
  return EXERCISES.filter((e) => (tab === KETTLEBELL.id ? e.equipment === 'kettlebells' : muscles.includes(e.primary[0]))).map((e, i) => ({ e, i, n: points(e) })).sort((a, b) => b.n - a.n || a.i - b.i).map((x) => x.e)
}
/** What to do instead of this exercise, best first. */
export const insteadOf = (exId: string, p: GenProfile, loadout: Loadout, used: string[], alts?: string[]): Exercise[] =>
  [...new Set([...(alts ?? []).filter((a) => a !== exId && !used.includes(a)).map(getExercise), ...alternatives(exId, p, used).filter((e) => usable(e, p) && hasLoad(e, { loadout }))])]
/** The label on the first three of a list. Never on something they can not do. */
export const rankLabel = (i: number): string | undefined => (['Recommended', '2nd pick', '3rd pick'] as const)[i]

const SHORT: Record<string, string> = { db: 'dumbbell', bb: 'barbell', kb: 'kettlebell', bw: 'bodyweight', abs: 'core', ab: 'core', tricep: 'triceps', bicep: 'biceps', delt: 'shoulders', delts: 'shoulders', pecs: 'chest', quad: 'quads', hams: 'hamstrings', hamstring: 'hamstrings', glute: 'glutes', calf: 'calf', legs: 'legs', leg: 'leg' }
const LEGS: Muscle[] = ['quads', 'hamstrings', 'glutes', 'inner thighs', 'calves'], BACK: Muscle[] = ['lats', 'upper back', 'traps'], ARMS: Muscle[] = ['biceps', 'triceps', 'forearms']
const plain = (t: string) => t.toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim()
const muscleText = (e: Exercise) => plain([...e.primary, partOf(e) ?? '', ...(e.primary.some((m) => LEGS.includes(m)) ? ['legs lower body'] : []), ...(e.primary.some((m) => BACK.includes(m)) ? ['back'] : []), ...(e.primary.some((m) => ARMS.includes(m)) ? ['arms'] : [])].join(' '))
/** Search by name, nickname, muscle, part of a muscle or equipment. Close spellings work too. */
export function findExercises(q: string, p: GenProfile, loadout: Loadout): Exercise[] {
  const words = plain(q).split(' ').filter(Boolean).map((w) => SHORT[w] ?? w)
  if (!words.length) return []
  const all = words.join(' ')
  const hit = EXERCISES.flatMap((e, i) => {
    const name = plain(e.name), nick = (NICKNAMES[e.id] ?? []).map(plain), muscle = muscleText(e)
    const text = ` ${name} ${nick.join(' ')} ${muscle} ${e.equipment} `
    if (!words.every((w) => text.includes(` ${w}`) || (w.length > 3 && text.includes(w)))) return []
    const n = (name === all || nick.includes(all) ? 60 : name.startsWith(all) ? 40 : words.every((w) => name.includes(w)) ? 30 : words.every((w) => muscle.includes(w)) ? 15 : 10)
    return [{ e, i, n: n + (caution(e, p, loadout) ? -25 : 0) + score(e, { big: true }, p) }]
  })
  if (hit.length) return hit.sort((a, b) => b.n - a.n || a.i - b.i).map((x) => x.e)
  const m = matchExercise(q, p.equipment)
  return m.kind === 'none' ? [] : m.kind === 'exact' ? [getExercise(m.id)] : [m.id, ...m.others].map(getExercise)
}
