import { EXERCISES, getExercise, isHold, needsOf, type Exercise, type Injury, type Pattern } from '../data/exercises'
import type { BodyFocus, Equipment, Level, Sex } from './types'
import type { Focus } from './plan'
import type { GearId } from '../data/gear'
import { gearOf, hasGear, isBodyweightOnly } from './equipment'
import { BASE_SETS, FOCUS_SETS } from './plan'
import { loadableFor, nearest, nextBelow, type Loadout } from './loading'
import type { Target } from './progress'
import { partOf } from '../data/parts'
import type { Volume } from './season'

export const BIG_RANGE: [number, number] = [6, 10]
/** In season: enough to keep strength, as long as the weight stays the same. */
export const IN_SEASON_SETS = 2
/** Explosive lifts: few reps, so every one of them is fast (NSCA). */
export const POWER_RANGE: [number, number] = [3, 5]
export const OTHER_RANGE: [number, number] = [8, 12]
/** Holds (planks) are timed: a new one starts at 20 to 30 seconds, not 8 to 12 reps. */
export const HOLD_RANGE: [number, number] = [20, 30]
export const rangeFor = (e: Exercise): [number, number] => (isHold(e) ? HOLD_RANGE : e.power || e.few ? POWER_RANGE : e.big ? BIG_RANGE : OTHER_RANGE)

// ---- deload ------------------------------------------------------------------------
/** Week 1 is the week the program started. */
export function programWeek(startKey: string, key: string): number {
  const ms = new Date(key + 'T00:00:00').getTime() - new Date(startKey + 'T00:00:00').getTime()
  return Math.max(1, Math.floor(Math.round(ms / 864e5) / 7) + 1)
}
/** Every 5th week (this is also the end of an advanced 4-week block). */
export const isDeloadWeek = (week: number) => week > 0 && week % 5 === 0
/** About 60% of normal volume, never fewer than 2 sets. */
export const deloadSets = (n: number) => Math.max(2, Math.round(n * 0.6))

// ---- session templates ----------------------------------------------------------------
interface Slot { pattern: Pattern; big?: boolean }
const S = (pattern: Pattern, big = false): Slot => ({ pattern, big })
export const SLOTS: Record<Focus, Slot[]> = {
  'Full body': [S('squat', true), S('hPush', true), S('hPull', true), S('hinge', true), S('vPush', true), S('vPull', true), S('core'), S('biceps'), S('triceps'), S('calf')],
  Upper: [S('hPush', true), S('hPull', true), S('vPush', true), S('vPull', true), S('sideDelt'), S('biceps'), S('triceps'), S('incPush'), S('rearDelt'), S('traps')],
  Lower: [S('squat', true), S('hinge', true), S('lunge'), S('legCurl'), S('calf'), S('glute'), S('legExt'), S('core')],
  Push: [S('hPush', true), S('vPush', true), S('incPush'), S('sideDelt'), S('triceps'), S('fly'), S('triceps')],
  Pull: [S('vPull', true), S('hPull', true), S('rearDelt'), S('biceps'), S('hPull'), S('biceps'), S('traps')],
  Legs: [S('squat', true), S('hinge', true), S('lunge'), S('legCurl'), S('legExt'), S('calf'), S('glute')],
}

/** How many exercises fit the session length and level. */
export function exerciseCount(mins: number, level: Level): number {
  const base = mins <= 30 ? 4 : mins <= 45 ? 5 : mins <= 60 ? 6 : 8
  if (level === 'new') return Math.min(base, 5)
  if ((level === 'intermediate' || level === 'advanced') && mins >= 60) return base + 1 // more sets per muscle
  return base
}

export interface GenProfile {
  sex: Sex
  weightKg: number
  level: Level
  focus?: BodyFocus
  equipment: Equipment[]
  /** the detailed list, once the person has given it */
  gear?: GearId[]
  injuries: string[]
  sessionMins: number
  /** joint-friendly choices first (heavier beginners, first weeks) */
  gentle?: boolean
  /** smaller exercises that go first, because their sport needs them most (data/sports.ts) */
  work?: Pattern[]
  /** their season asks for more or less lifting (lib/season.ts) */
  volume?: Volume
}

/** How many sets we suggest and why. `from` is what it was before. */
export interface SetSuggestion { n: number; from: number; why: string }
export interface PlannedSet { reps: number; kg: number; /** ramp = a light or medium step before a test, push = the optional last set with a spotter. Neither one is judged. */ kind: 'work' | 'top' | 'back' | 'ramp' | 'test' | 'push'; rir?: number }
export interface PlannedExercise {
  exId: string; range: [number, number]; sets: PlannedSet[]; target: Target; first: boolean
  /** from an imported plan: the weight was left blank and is asked at the first set */
  ask?: { reps: number }
  /** came from the person's own plan, so the weights are theirs rather than a guess */
  source?: 'plan'
  /** from an imported plan ("A or B"): the exercises one tap of Swap moves between */
  alts?: string[]
  /** a lighter day ("15–20% lighter than Mon"): never changes the saved target for the heavy day */
  lighter?: boolean
  /** what their last workouts suggest for the number of sets */
  sugg?: SetSuggestion
  /** the plan's weight is for equipment the person has not ticked: ask once if they have it */
  need?: { kg: number; eq: 'kettlebells' | 'dumbbells' }
}

const LEVEL_FACTOR: Record<Level, number> = { new: 0.8, beginner: 0.9, intermediate: 1.1, advanced: 1.3 }

/** First working weight: a share of body weight, rounded to something the user can load. */
export function startWeight(e: Exercise, p: Pick<GenProfile, 'sex' | 'weightKg' | 'level'>, loadable: number[]): number {
  if (e.equipment === 'bodyweight' || e.startPct === 0) return 0
  const raw = e.startPct * p.weightKg * LEVEL_FACTOR[p.level] * (p.sex === 'female' ? 0.7 : 1)
  return nearest(loadable, raw)
}

const sore = (e: Exercise, injuries: string[]) => e.avoid.some((a) => injuries.includes(a as Injury))
/** Nothing is planned unless the person has everything it needs. Moves that need nothing always work. */
export const usable = (e: Exercise, p: Pick<GenProfile, 'equipment' | 'gear' | 'injuries'>) => hasGear(gearOf(p), needsOf(e)) && !sore(e, p.injuries)

/** Joint-friendly moves: machines, supported or bodyweight-on-an-incline, light hinges. */
export const GENTLE_IDS = new Set([
  'goblet-squat', 'leg-press', 'incline-push-up', 'machine-chest-press', 'machine-shoulder-press', 'lat-pulldown',
  'seated-cable-row', 'chest-supported-row', 'dumbbell-rdl', 'step-up', 'band-row', 'band-pulldown', 'band-chest-press', 'inverted-row',
])

export function score(e: Exercise, slot: Pick<Slot, 'big'>, p: GenProfile): number {
  let s = e.power ? -50 : 0 // needs practice, so it is never the app's own pick
  if (p.gentle && GENTLE_IDS.has(e.id)) s += 6
  if (!!slot.big === e.big) s += 3
  if (p.level === 'new') s += e.simple ? 4 : 0
  else if (e.equipment === 'barbell' && (p.level === 'intermediate' || p.level === 'advanced') && e.big) s += 2
  else if (e.equipment === 'dumbbells' && p.level === 'beginner') s += 1
  // with equipment, bodyweight moves are mixed in on purpose (see mixBodyweight), not by default; core is the exception
  if (e.equipment === 'bodyweight' && e.pattern !== 'core' && !isBodyweightOnly(p.equipment)) s -= 2
  return s
}

export interface SessionOptions {
  focus: Focus
  /** 0 for the first session of this kind in the week, 1 for the second... used to vary exercises */
  sessionIndex?: number
  deload?: boolean
  swaps?: Record<string, string>
  progress?: Record<string, Target>
  loadout: Loadout
  /** how many exercises, when it is not worked out from the time and level */
  count?: number
  /** exercises to pass over when there is something else, for a second or third recommendation */
  avoid?: ReadonlySet<string>
}

/**
 * The day's places in order. Someone who trains for a sport gets the smaller exercises of that sport first.
 * The big lifts stay in front. A full body day has no room after them, so there two of its places go to the sport, other ones each day.
 */
export function slotsFor(focus: Focus, work: Pattern[] | undefined, index = 0): Slot[] {
  const all = SLOTS[focus]
  if (!work?.length) return all
  const region: Pattern[] = focus === 'Lower' || focus === 'Legs' ? ['lunge', 'legCurl', 'legExt', 'calf', 'glute', 'core']
    : focus === 'Push' ? ['incPush', 'sideDelt', 'triceps', 'fly', 'core'] : focus === 'Pull' ? ['rearDelt', 'biceps', 'traps', 'core']
    : focus === 'Upper' ? ['incPush', 'sideDelt', 'triceps', 'rearDelt', 'biceps', 'traps', 'core'] : ['lunge', 'legCurl', 'legExt', 'calf', 'glute', 'core', 'incPush', 'sideDelt', 'triceps', 'rearDelt', 'biceps', 'traps', 'vPull']
  const mine = work.filter((p) => region.includes(p)), at = mine.length ? (index * 2) % mine.length : 0
  const first = [...mine.slice(at), ...mine.slice(0, at)].map((p) => S(p, p === 'vPull'))
  const lead = focus === 'Full body' ? 4 : all.filter((s) => s.big).length
  const rest = all.slice(lead).filter((s, i, l) => !first.some((f) => f.pattern === s.pattern) || l.findIndex((x) => x.pattern === s.pattern) !== i)
  return focus === 'Full body' ? [...all.slice(0, lead), ...first.slice(0, 2), ...rest, ...first.slice(2)] : [...all.slice(0, lead), ...first, ...rest]
}

/** Build one session: exercises, sets, rep ranges and target weights. */
export function generateSession(p: GenProfile, o: SessionOptions): PlannedExercise[] {
  const full = o.count ?? exerciseCount(p.sessionMins, p.level), want = p.volume === 'less' ? Math.min(full, Math.max(5, full - 2)) : full
  const chosen: Exercise[] = []
  for (const slot of slotsFor(o.focus, p.work, o.sessionIndex)) {
    if (chosen.length >= want) break
    if (p.gentle && slot.pattern === 'lunge') continue // lunges come later, once joints are used to the load
    let pool = EXERCISES.filter((e) => e.pattern === slot.pattern && !e.extra && usable(e, p) && hasLoad(e, o) && !chosen.includes(e))
    // a second exercise for the same muscle works another part of it when there is one
    if (o.count) { const other = pool.filter((e) => !chosen.some((c) => partOf(c) === partOf(e))); if (other.length) pool = other }
    if (pool.length === 0) continue
    const points = (e: Exercise) => score(e, slot, p) - (o.avoid?.has(e.id) ? 20 : 0)
    const best = Math.max(...pool.map(points))
    const top = pool.filter((e) => points(e) === best)
    let pick = top[(o.sessionIndex ?? 0) % top.length]
    const swapped = o.swaps?.[pick.id] ? EXERCISES.find((e) => e.id === o.swaps![pick.id]) : undefined
    if (swapped && usable(swapped, p) && !chosen.includes(swapped) && !o.avoid?.has(swapped.id)) pick = swapped
    chosen.push(pick)
  }
  if (!isBodyweightOnly(p.equipment)) mixBodyweight(chosen, want, p, o)
  return chosen.map((e) => plan(e, p, o))
}

/** Two or more workouts on one day: every big lift first, then smaller ones, which drop out when time runs short. */
export function joinSessions(list: PlannedExercise[][]): PlannedExercise[] {
  const seen = new Set<string>()
  const all = list.flat().filter((p) => !seen.has(p.exId) && !!seen.add(p.exId))
  return [...all.filter((p) => getExercise(p.exId).big), ...all.filter((p) => !getExercise(p.exId).big)]
}

/** A weighted exercise needs sizes the user owns (e.g. kettlebells), otherwise it is skipped. */
export const hasLoad = (e: Exercise, o: Pick<SessionOptions, 'loadout'>) => loadableFor(e.equipment, o.loadout).length > 0

const isFree = (e: Exercise) => e.equipment === 'bodyweight' || e.equipment === 'pullup'
/** Bodyweight moves that help each kind of day, best first. */
export const MIX: Record<Focus, string[]> = {
  'Full body': ['plank', 'push-up', 'dead-bug', 'side-plank'],
  Upper: ['push-up', 'pull-up', 'plank', 'inverted-row'],
  Lower: ['plank', 'single-leg-rdl', 'side-plank'],
  Push: ['push-up', 'decline-push-up', 'plank'],
  Pull: ['pull-up', 'inverted-row', 'dead-bug'],
  Legs: ['plank', 'reverse-lunge', 'side-plank'],
}
/**
 * People with equipment still get bodyweight moves where they help: push-ups, pull-ups and core.
 * If the session has none, one is added (or replaces the last accessory when the session is full).
 */
export function mixBodyweight(chosen: Exercise[], want: number, p: GenProfile, o: Pick<SessionOptions, 'focus' | 'sessionIndex' | 'avoid'>): void {
  if (chosen.some(isFree)) return
  const options = MIX[o.focus].map((id) => EXERCISES.find((e) => e.id === id)!).filter((e) => usable(e, p) && !chosen.includes(e))
  if (options.length === 0) return
  const fresh = options.filter((e) => !o.avoid?.has(e.id))
  const from = fresh.length ? fresh : options
  const add = from[(o.sessionIndex ?? 0) % from.length]
  if (chosen.length < want) { chosen.push(add); return }
  if (p.work?.length) return // what their sport needs is not traded for a bodyweight move
  for (let i = chosen.length - 1; i >= 0; i--) {
    if (!chosen[i].big) { chosen[i] = add; return }
  }
  chosen.push(add) // every exercise is a big lift: add one short bodyweight move rather than drop a lift
}

/** A short bodyweight warm-up for the day (shown before the workout, not logged). */
export function warmupFor(focus: Focus, p: Pick<GenProfile, 'equipment' | 'gear' | 'injuries'>): { id: string; name: string; reps: number }[] {
  const ids = focus === 'Lower' || focus === 'Legs' ? ['bodyweight-squat', 'glute-bridge']
    : focus === 'Upper' || focus === 'Push' ? ['push-up', 'prone-y-raise']
    : focus === 'Pull' ? ['prone-y-raise', 'dead-bug']
    : ['bodyweight-squat', 'push-up']
  return ids.map((id) => getExercise(id)).filter((e) => usable(e, p)).map((e) => ({ id: e.id, name: e.name, reps: e.pattern === 'core' ? 6 : 8 }))
}

/** Sets, reps and weights for one exercise. */
export function plan(e: Exercise, p: GenProfile, o: Pick<SessionOptions, 'focus' | 'deload' | 'progress' | 'loadout'>): PlannedExercise {
  const loadable = loadableFor(e.equipment, o.loadout)
  const range = rangeFor(e)
  const saved = o.progress?.[e.id]
  const target: Target = saved ?? { kg: startWeight(e, p, loadable), reps: range[0] }
  const focus = p.focus ?? 'both'
  let n = e.region === 'core' ? BASE_SETS : e.region === focus ? FOCUS_SETS : BASE_SETS
  if (p.volume === 'more' && e.big) n = Math.min(5, n + 1)
  if (p.volume === 'less') n = IN_SEASON_SETS
  if (o.deload) n = deloadSets(n)

  const sets: PlannedSet[] = []
  const advancedBig = p.level === 'advanced' && e.big && !o.deload
  for (let i = 0; i < n; i++) {
    if (advancedBig && i > 0) {
      const back = nearest(loadable, target.kg * 0.9)
      const kg = back < target.kg ? back : nextBelow(loadable, target.kg) ?? target.kg
      sets.push({ reps: target.reps, kg, kind: 'back', rir: 2 })
    } else if (advancedBig) sets.push({ reps: target.reps, kg: target.kg, kind: 'top', rir: 1 })
    else sets.push({ reps: target.reps, kg: target.kg, kind: 'work', ...(p.volume === 'less' ? { rir: 2 } : p.level === 'advanced' ? { rir: 1 } : {}) })
  }
  return { exId: e.id, range, sets, target, first: !saved }
}

/** Other exercises that work the same main muscle with equipment the user has. Best first. */
export function alternatives(exId: string, p: GenProfile, exclude: string[] = []): Exercise[] {
  const cur = getExercise(exId)
  if (cur.custom) return [] // a user's own exercise has no known muscles to match on
  return EXERCISES.filter((e) => e.id !== exId && !exclude.includes(e.id) && e.primary[0] === cur.primary[0] && (!e.power || !!cur.power) && usable(e, p))
    .map((e) => ({ e, s: (e.pattern === cur.pattern ? 4 : 0) + (e.big === cur.big ? 2 : 0) + (p.level === 'new' && e.simple ? 2 : 0) + (e.equipment === cur.equipment ? 1 : 0) }))
    .sort((a, b) => b.s - a.s)
    .map((x) => x.e)
}

/** Is there another exercise Swap can move to? Used to disable the button when there is none. */
export function canSwap(exercises: { exId: string; swappedFrom?: string; alts?: string[] }[], i: number, p: GenProfile): boolean {
  const cur = exercises[i]
  if (!cur) return false
  return nextSwap(cur.exId, cur.swappedFrom ?? cur.exId, exercises.map((e) => e.exId), p, cur.alts) !== undefined
}

/** A lighter or shrunk day: one set fewer (light) or 2 sets (shrunk), never below 2. */
export function shrinkSets(planned: PlannedExercise[], mode: 'light' | 'shrunk'): PlannedExercise[] {
  return planned.map((x) => ({ ...x, sets: x.sets.slice(0, mode === 'shrunk' ? 2 : Math.max(2, x.sets.length - 1)) }))
}

/**
 * The exercise one Swap tap moves to: the original, then each alternative in turn, then back to the original.
 * `used` are the other exercises already in the session.
 */
export function nextSwap(currentId: string, originalId: string, used: string[], p: GenProfile, alts?: string[]): string | undefined {
  // an imported plan says "A or B": swap between exactly those
  const cycle = alts?.length ? [originalId, ...alts] : [originalId, ...alternatives(originalId, p, used.filter((u) => u !== currentId && u !== originalId)).map((a) => a.id)]
  const i = cycle.indexOf(currentId)
  const next = cycle[(i + 1) % cycle.length]
  return next === currentId ? undefined : next
}
