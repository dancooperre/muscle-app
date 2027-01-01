import { FEELS, KINDS_OF, PARTS_OF, RECOVERY, RECOVERY_MOVES, type Feel, type RecoveryKind, type RecoveryOption, type RecoveryPart } from '../data/recovery'
import { getExercise, type Muscle } from '../data/exercises'
import type { GearId } from '../data/gear'
import { SORE_SPOTS, type SoreId } from '../data/sore'
import { cleanAbs, isAbs, stepsTime, type AbsRun, type AbsStep } from './abs'
import { badReason, type DayCheck } from './daycheck'
import type { Group } from './restdays'
import { isStarted, type SessionLog } from './session'
import { cleanSore } from './sore'
import { addDays, parseYmd, ymd, type ActivityLog } from './week'

/** Recovery for rest days and days that feel off. It never changes the plan, never counts as a workout and is never missed. */

// ---- in the log --------------------------------------------------------------------------------------------
export const RECOVERY_NAME = 'Recovery'
export const isRecovery = (l: Pick<ActivityLog, 'activity' | 'lift'>): boolean => !l.lift && l.activity === RECOVERY_NAME

// ---- what they said today ----------------------------------------------------------------------------------
/** Kept for that day only. */
export interface FeelsOff { date: string; feels: Feel[]; spots: SoreId[] }
const isObj = (v: unknown): v is Record<string, unknown> => typeof v === 'object' && v !== null && !Array.isArray(v)
export function cleanFeels(v: unknown): FeelsOff | undefined {
  if (!isObj(v) || typeof v.date !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(v.date)) return undefined
  const has = Array.isArray(v.feels) ? v.feels : []
  return { date: v.date, feels: (Object.keys(FEELS) as Feel[]).filter((x) => has.includes(x)), spots: cleanSore(v.spots) ?? [] }
}
export const feelsOn = (v: FeelsOff | undefined, today: string): FeelsOff => (v?.date === today ? v : { date: today, feels: [], spots: [] })
/** Tap a feeling on or off. Taking "Sore muscles" off forgets the spots too. */
export function tapFeel(v: FeelsOff, f: Feel): FeelsOff {
  const feels = v.feels.includes(f) ? v.feels.filter((x) => x !== f) : [...v.feels, f]
  return { ...v, feels, spots: feels.includes('sore') ? v.spots : [] }
}
/** Pain or being sick: rest, and nothing to start. */
export const mustRest = (v: FeelsOff): 'pain' | 'sick' | undefined => (v.feels.includes('pain') ? 'pain' : v.feels.includes('sick') ? 'sick' : undefined)

// ---- what they trained lately ------------------------------------------------------------------------------
/** Today and the two days before it: soreness is mostly gone after that. */
export const LATELY = 3
const SPOT: Record<Muscle, SoreId> = {
  chest: 'chest', shoulders: 'shoulders', 'rear delts': 'shoulders', biceps: 'arms', triceps: 'arms', forearms: 'arms', lats: 'upper-back', 'upper back': 'upper-back', traps: 'upper-back',
  core: 'abs', glutes: 'glutes', 'inner thighs': 'glutes', quads: 'quads', hamstrings: 'hamstrings', calves: 'calves',
}
const OF_GROUP: Record<Group, SoreId[]> = { push: ['chest', 'shoulders', 'arms'], pull: ['upper-back', 'arms'], legs: ['quads', 'hamstrings', 'glutes', 'calves'] }
const WET = /\b(swim|row(ing)?\b|climb|paddl|kayak)/i, FEET = /\b(run|jog|sprint|walk|hik|bik|cycl|sport|class|soccer|football|basketball|baseball|softball|volleyball|tennis|hockey|lacrosse|rugby|track|danc|skat|ski|jump|game|practice)/i
export interface Lately { /** most work first */ spots: SoreId[]; /** "Upper workout", "running" */ did: string[]; /** what they tapped under "Are you sore?" after those workouts */ sore: SoreId[] }
export function lately(s: { sessions: Record<string, SessionLog>; logs: readonly ActivityLog[] }, today: string): Lately {
  const from = ymd(addDays(parseYmd(today), 1 - LATELY)), inside = (d: string) => d >= from && d <= today
  const score = new Map<SoreId, number>(), did: string[] = [], sore: SoreId[] = []
  const add = (id: SoreId, n: number) => score.set(id, (score.get(id) ?? 0) + n)
  const worked = (exId: string, sets: number) => { const e = getExercise(exId); e.primary.forEach((m) => add(SPOT[m], sets)); e.secondary.forEach((m) => add(SPOT[m], sets / 2)) }
  const name = (x: string) => { if (!did.includes(x)) did.push(x) }
  for (const x of Object.values(s.sessions).sort((a, b) => (a.date < b.date ? 1 : -1))) {
    if (!inside(x.date) || !isStarted(x) || !x.exercises.some((e) => e.sets.length)) continue
    x.exercises.forEach((e) => { if (e.sets.length) worked(e.exId, e.sets.length) })
    sore.push(...(x.sore ?? []))
    name(`${x.focus} workout`)
  }
  for (const l of s.logs) {
    if (!inside(l.date) || isRecovery(l)) continue
    if (l.lift) {
      if (l.lift.exercises?.length) l.lift.exercises.forEach((e) => worked(e.exId, e.sets.length))
      else l.lift.groups.forEach((g) => OF_GROUP[g].forEach((id) => add(id, 3)))
      name(`${l.lift.what} workout`)
    } else if (isAbs(l)) { add('abs', 3); name('abs') }
    // a sport we do not know says nothing about muscles, so we do not guess
    else if (WET.test(l.activity)) { add('shoulders', 3); add('upper-back', 3); name(l.activity) }
    else if (FEET.test(l.activity)) { OF_GROUP.legs.forEach((id) => add(id, 3)); name(l.activity) }
  }
  return { spots: [...score].sort((a, b) => b[1] - a[1]).map(([id]) => id), did, sore: cleanSore(sore) ?? [] }
}

// ---- which moves -------------------------------------------------------------------------------------------
export interface Person { age: number; injuries: readonly string[]; gear: readonly GearId[] }
export const okMove = (id: string, p: Pick<Person, 'injuries'>): boolean => !RECOVERY_MOVES[id].avoid.some((x) => p.injuries.includes(x))
/** Leaves out what an injury from their answers rules out. */
export const recoveryMoves = (o: Pick<RecoveryOption, 'moves'>, p: Pick<Person, 'injuries'>): string[] => o.moves.filter((id) => okMove(id, p))
/** Something of it has to be left, and its own kind of move too: a roller option without rolling is not one. */
const fits = (o: RecoveryOption, p: Person): boolean => {
  if (o.kind === 'out') return !o.gear || o.gear.some((g) => p.gear.includes(g))
  const left = recoveryMoves(o, p)
  return left.length >= Math.min(2, o.moves.length) && (o.kind !== 'roll' || left.some((id) => RECOVERY_MOVES[id].kind === 'roll'))
}
export const recoveryList = (p: Person): RecoveryOption[] => RECOVERY.filter((o) => fits(o, p))

const listText = (a: string[]) => (a.length < 2 ? a.join('') : `${a.slice(0, -1).join(', ')} and ${a[a.length - 1]}`)
export const spotText = (ids: readonly SoreId[]): string => listText(ids.map((id) => SORE_SPOTS.find((x) => x.id === id)!.label.toLowerCase()))
const TOP = 3
/** One made for these spots: easy moves first, then the stretches, then a minute or two of breathing. */
export function forSpots(id: string, name: string, spots: readonly SoreId[], p: Person): RecoveryOption | undefined {
  const of = SORE_SPOTS.filter((x) => spots.includes(x.id)), moves = [...new Set([...of.flatMap((x) => x.move), ...of.flatMap((x) => x.stretch)])].filter((m) => okMove(m, p))
  if (!moves.length) return undefined
  return { id, name, why: `Easy on your ${spotText(spots)}.`, part: 'whole', kind: 'stretch', moves: [...moves, 'belly'], spots: [...spots] }
}

// ---- the clock (the same one as Quick abs) -----------------------------------------------------------------
const READY = 10, NEXT = 8, SWITCH = 5
/** Children hold a little shorter. Breathing alone is 5 minutes, the least the NHS advises, and 90 seconds after other moves. */
export function recoverySteps(moves: readonly string[], age: number): AbsStep[] {
  const work = age < 14 ? 20 : 30, out: AbsStep[] = []
  moves.forEach((id, k) => {
    const m = RECOVERY_MOVES[id], rest = k ? NEXT : READY
    if (m.kind === 'breathe') out.push({ id, work: moves.length === 1 ? 300 : 90, rest })
    else if (m.sides) out.push({ id, side: 0, work, rest }, { id, side: 1, work, rest: SWITCH })
    else out.push({ id, work, rest })
  })
  return out
}
export const recoverySecs = (o: RecoveryOption, p: Person): number => (o.mins ? o.mins * 60 : stepsTime(recoverySteps(recoveryMoves(o, p), p.age)))
export const recoverySide = (s: AbsStep): string | undefined => (s.side === undefined ? undefined : `${s.side ? 'Right' : 'Left'} ${RECOVERY_MOVES[s.id]?.sides ?? 'side'}`)
export const cleanRecoveryRun = (v: unknown): AbsRun | undefined => cleanAbs(v, RECOVERY_MOVES)

// ---- recommended -------------------------------------------------------------------------------------------
export interface RecoveryDay { feels: FeelsOff; lately: Lately; check?: DayCheck; /** nothing planned today */ rest: boolean; /** 0 to 23 */ hour: number }
export interface RecoveryPick { o: RecoveryOption; why: string }
export const MOST = 4
export const LEAST = 3
/** What they said feels off comes first. Said nothing: what they trained lately. Then the day itself. Nothing at all for pain or being sick. */
export function recoveryPicks(p: Person, d: RecoveryDay): RecoveryPick[] {
  if (mustRest(d.feels)) return []
  const list = recoveryList(p), out: RecoveryPick[] = [], said = d.feels.feels, late = d.hour >= 19 || d.hour < 4
  const put = (o: RecoveryOption | undefined, why: string) => { if (o && out.length < MOST && !out.some((x) => x.o.id === o.id)) out.push({ o, why }) }
  const add = (ids: string[], why: string) => put(ids.map((id) => list.find((o) => o.id === id)).find((o) => o && !out.some((x) => x.o.id === o.id)), why)

  const roll = (spots: readonly SoreId[]) => { const r = list.find((o) => o.kind === 'roll' && o.spots!.some((x) => spots.includes(x))); if (r) put(r, 'If you have a foam roller. It can ease sore muscles a little.') }
  const spots = d.feels.spots.length ? d.feels.spots : said.includes('sore') || !said.length ? d.lately.sore : []
  if (spots.length) {
    put(forSpots('sore', 'For your sore spots', spots, p), d.feels.spots.length ? `You said you are sore here: ${spotText(spots)}. Go easy.` : `After your last workouts you said you are sore here: ${spotText(spots)}.`)
    roll(spots)
  }
  if (said.includes('stiff')) add(['loosen', 'reset'], 'You feel stiff. Slow moves get you going again, with no holding.')
  if (said.includes('slept')) add(late ? ['wind', 'calm'] : ['calm', 'breathe'], late ? 'You slept badly, so here is a slow end to the day.' : 'You slept badly. Keep it short and quiet today.')
  if (said.includes('stressed')) add(['breathe', 'calm'], 'You feel stressed. Slow breathing can help you calm down.')
  if (said.includes('tired')) add(late ? ['calm', 'wind'] : ['walk'], late ? 'You feel tired. A few soft moves, then bed.' : 'You feel tired. An easy walk outside asks little of you. Resting is fine too.')

  const top = d.lately.spots.slice(0, TOP)
  if (top.length && !spots.length) put(forSpots('recent', 'For what you trained', top, p), `From your last ${LATELY} days: ${listText(d.lately.did.slice(0, 3).map((x) => x.toLowerCase()))}. These moves are for your ${spotText(top)}.`)
  const bad = !said.length ? badReason(d.check, p.age) : undefined
  if (bad) add(['calm', 'breathe'], `${bad[0].toUpperCase()}${bad.slice(1)}, so take it slow.`)
  if (late) add(['wind', 'calm', 'breathe'], 'Slow and quiet, good for the evening.')
  else add(['walk'], d.rest ? 'It is a rest day. An easy walk keeps you moving without tiring you out.' : 'Easy moving for between your workouts.')
  if (out.length < LEAST) add(['whole', 'loosen', 'reset'], 'A bit of everything, when you are not sure.')
  if (out.length < LEAST) add(['loosen', 'reset', 'calm', 'breathe'], 'Short and easy, on any day.')
  if (out.length < LEAST) add(['calm', 'breathe', 'walk'], 'Calm, and right on any day.')
  return out
}

/** All of them, by kind, with what they picked. */
export const filterRecovery = (l: readonly RecoveryOption[], f: { part?: RecoveryPart; kind?: RecoveryKind }): RecoveryOption[] => l.filter((o) => (!f.part || o.part === f.part) && (!f.kind || o.kind === f.kind))
export const isPart = (v: unknown): v is RecoveryPart => typeof v === 'string' && Object.hasOwn(PARTS_OF, v)
export const isKind = (v: unknown): v is RecoveryKind => typeof v === 'string' && Object.hasOwn(KINDS_OF, v)

/** Words for a day to rest. Under 18 an adult comes first. */
export function restWords(why: 'pain' | 'sick', age: number): { title: string; lines: string[] } {
  const minor = age < 18
  return why === 'pain'
    ? { title: 'Then rest it today', lines: ['Do not stretch or roll something that hurts, and do not train it.', minor ? 'Tell a parent, your coach or another adult you trust today.' : 'If it is sharp, swollen, numb, or not better in a few days, ask a doctor.'] }
    : { title: 'Then today is for resting', lines: ['Skip training while you have a fever, a cough in your chest, an upset stomach or aches all over. Drink enough and sleep.', minor ? 'Tell a parent or another adult how you feel.' : 'Ask a doctor if it gets worse or does not pass.'] }
}
