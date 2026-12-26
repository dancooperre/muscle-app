import { ABS, LEVEL_NAME, type AbsHard, type AbsLevel, type AbsWorkout } from '../data/abs'
import { absDone, absPool } from './abs'
import { badReason, isBadDay, type DayCheck } from './daycheck'
import type { GenProfile } from './program'
import type { Group } from './restdays'
import { positionOf } from './sportplan'
import type { Profile } from './types'
import { addDays, changesPlan, parseYmd, ymd, type ActivityLog } from './week'

/**
 * "Recommended for you" on the quick abs page (Dan, December 26, 2026): which of our own ab workouts fit this person today,
 * and why. Only workouts from ABS, never a new one, and only as hard as they may go. It reads the plan and changes nothing.
 */
export interface AbsDay {
  /** what is on the plan today. No muscles means a rest day. */
  groups: readonly Group[]; title: string; /** that workout is done */ done: boolean
  /** they trained or logged something else on a rest day */ other?: boolean
  /** they tapped "I'm spent today" */ spent: boolean; check?: DayCheck
  /** ab workouts today, and in the last 7 days with today */ had: number; week: number
  /** 0 to 23 */ hour: number
}
type P = Pick<Profile, 'age' | 'level' | 'goal' | 'sport'>
type Body = Pick<GenProfile, 'equipment' | 'gear' | 'injuries'>
export interface AbsPick { w: AbsWorkout; why: string; /** an easier pace than they normally have, on a rough day */ pace?: AbsHard; /** a Challenge one, for someone under 18 */ push?: true }
interface Rule { ids: string[]; why: string | ((w: AbsWorkout) => string); /** the ones at their level go first. Not for calm ones. */ level?: boolean }

/** The levels that fit someone: from, up to. Only what we recommend, all of them can be picked. `pushRule` goes above it on purpose. */
export function levelsFor(p: Pick<P, 'age' | 'level'>, hard: AbsHard): [AbsLevel, AbsLevel] {
  if (hard < 3) return hard === 1 ? [1, 2] : [2, 3]
  return p.level === 'advanced' ? [4, 6] : [3, 4]
}

export const LEAST_PICKS = 3
export const MOST_PICKS = 4
/** Two to four times a week is plenty (Harvard Health). */
export const PLENTY = 4

/** What the logs say about their abs and today. */
export function absCounts(logs: readonly ActivityLog[], today: string): Pick<AbsDay, 'had' | 'week' | 'spent'> {
  const from = ymd(addDays(parseYmd(today), -6)), abs = absDone([...logs])
  return { had: abs.filter((l) => l.date === today).length, week: abs.filter((l) => l.date >= from && l.date <= today).length, spent: logs.some((l) => l.date === today && changesPlan(l)) }
}

/** A day to take it easy, and the reason in words. */
export function roughWhy(p: Pick<P, 'age'>, d: AbsDay): string | undefined {
  if (isBadDay(d.check, p.age)) return badReason(d.check, p.age)
  if (d.spent) return 'you said you are spent today'
  return d.had ? 'you already did abs today' : undefined
}

/** Around the workout of today, so the two never fight for the same muscles. */
function dayRule(d: AbsDay): Rule | undefined {
  const legs = d.groups.includes('legs'), arms = d.groups.some((g) => g !== 'legs')
  if (!d.groups.length) return d.other ? undefined : { level: true, ids: ['classic', 'nine', 'total', 'planks', 'burner', 'updown', 'basics', 'w5a', 'w4a', 'w6b'], why: 'No lifting today, so there is room to train your whole middle.' }
  if (!d.done) return { ids: ['wake', 'floor', 'three', 'standing'], why: `${d.title} is still to come today. These slow moves leave you fresh for the big lifts.` }
  if (legs && arms) return { ids: ['floor', 'wake', 'three'], why: `You did ${d.title} today, so this one is slow and calm.` }
  if (legs) return { ids: ['planks', 'three', 'upper', 'knees', 'b2a', 'b5a'], why: `Your legs worked today. Here they get a break, and your abs do the work.` }
  return { ids: ['lower', 'lower3', 'lower1', 'pilates', 'floor', 'l1a', 'l1b', 'l5a', 'l6a'], why: `You did ${d.title} today. This one is on your back, so your arms and shoulders can rest.` }
}

/**
 * Under 18 a Challenge workout is always one of the picks (Dan, December 26, 2026: "they're the ones who want to be pushed to
 * their limit"), except on a rough day or after plenty of abs. Moves above their pace are still swapped for easier ones.
 */
function pushRule(p: P, d: AbsDay, hard: AbsHard): string | undefined {
  if (p.age >= 18 || d.week >= PLENTY) return undefined
  const when = d.groups.length && !d.done ? ` Do it after ${d.title}, not before.` : ''
  return `Want to push yourself? This is a Challenge.${when} ${hard < 3 ? 'The hardest moves are easier ones for you, so your form stays good.' : 'Stop a set when your form slips.'}`
}

function sportRule(p: P): Rule | undefined {
  const at = positionOf(p.sport)
  if (!at || at.sport.by) return undefined
  const { needs } = at.pos, name = at.sport.label
  return (needs.speed ?? 0) >= 3 || (needs.stamina ?? 0) >= 3
    ? { level: true, ids: ['stride', 'runner', 'updown'], why: `For ${name}: a strong middle helps you stay tall when you run.` }
    : { level: true, ids: ['sides', 'waist', 'sides3', 'knees', 's4a', 's5a', 's5b', 's6a'], why: `For ${name}: strong sides help you stay steady when you turn or get pushed.` }
}

/** Under 14 nobody picks a goal, so there is no reason to name one. */
function goalRule(p: P): Rule | undefined {
  if (p.age < 14) return undefined
  if (p.goal === 'cut') return { level: true, ids: ['nine', 'classic', 'total', 'stride', 'updown', 'basics'], why: 'For your goal: it trains every part of your core, so you keep muscle while food takes care of the fat.' }
  return { level: true, ids: ['hollow', 'total', 'lower', 'lower3', 'burner', 'classic', 'upper', 'basics', 'floor', 'c3a', 'c5a', 'l3a', 'w5a', 'c6a'], why: 'For your goal, more muscle: controlled moves that make your abs work hard.' }
}

const spotRule = (injuries: readonly string[]): Rule | undefined => (injuries.length ? { level: true, ids: ABS.map((w) => w.id), why: `Good with a sore ${injuries.join(' or ')}: we did not have to swap a single move.` } : undefined)

function timeRule(hour: number): Rule | undefined {
  if (hour >= 4 && hour < 10) return { ids: ['wake', 'standing', 'standing2'], why: 'A gentle start for the morning.' }
  return hour >= 20 || hour < 4 ? { ids: ['floor', 'three', 'pilates', 'bridge'], why: 'Slow and quiet, good for the evening.' } : undefined
}

/**
 * Three or four workouts, the most important reason first, each with a reason of its own. The seed (how many they did)
 * brings other ones next time. On a rough day everything is easy.
 */
export function absPicks(p: P, d: AbsDay, seed: number, hard: AbsHard, body: Body): AbsPick[] {
  const rough = roughWhy(p, d), top: AbsHard = rough ? 1 : hard, pool = new Set(absPool(top, body)), out: AbsPick[] = []
  const as = (w: AbsWorkout) => w.moves.every((id) => pool.has(id)) // nothing has to be swapped
  const [low, high] = levelsFor(p, top), fits = ABS.filter((w) => w.hard <= top && w.level <= high)
  const add = (r: Rule | undefined, need: 'as is' | 'any' = 'any') => {
    if (!r || out.length >= MOST_PICKS) return
    const left = r.ids.flatMap((id) => fits.filter((w) => w.id === id && !out.some((o) => o.w === w))), clean = left.filter(as), ok = clean.length || need === 'as is' ? clean : left
    const mine = r.level ? ok.filter((w) => w.level >= low) : [], from = mine.length ? mine : ok, w = from[seed % from.length]
    if (w) out.push({ w, why: typeof r.why === 'string' ? r.why : r.why(w), ...(rough ? { pace: 1 as const } : {}) })
  }
  if (rough) add({ ids: ['three', 'floor', 'wake', 'l1a', 'k1b', 'b1b'], why: `${rough[0].toUpperCase()}${rough.slice(1)}, so take it slow. Resting is fine too.` })
  // the reasons that ask for more wait for a better day
  if (!rough) add(dayRule(d))
  const push = rough ? undefined : pushRule(p, d, hard)
  if (push) {
    const all = ABS.filter((w) => w.level === 6 && !out.some((o) => o.w === w)), clean = all.filter(as), from = clean.length ? clean : all
    out.push({ w: from[seed % from.length], why: push, push: true })
  }
  add(spotRule(body.injuries), 'as is')
  if (!rough) { add(goalRule(p)); add(sportRule(p)) }
  add(timeRule(d.hour))
  const level: Rule = { level: true, ids: fits.map((w) => w.id), why: rough ? 'Easy moves at an easy pace.' : (w) => `${LEVEL_NAME[w.level]} level, which fits you now.` }
  while (out.length < LEAST_PICKS) { const n = out.length; add(level); if (out.length === n) break }
  return out
}
