import { getExercise, isHold, type Exercise } from '../data/exercises'
import { makeOwnExercise, matchExercise } from './exmatch'
import { groupsOfExercises } from './restdays'
import { NAME_MAX, nameTaken, readyOnes, sameWorkout, type SavedWorkout } from './myworkouts'
import { customDayFor, lifts, newLift, sanitizeCustomPlan, tidyBlocks, uid, type CustomDay, type CustomPlan, type DBlock, type DDay, type DItem } from './plandraft'
import { extract } from './planparse'
import type { Equipment, Units } from './types'
import { addDays, parseYmd, weekdayIndex, ymd } from './week'

/**
 * "Use my own workout" (Dan, January 1, 2027: "They want to click on day, say I'm going to do this, this, and this, and
 * have it ready for them to do that"). They pick a day and type what they do. The workout is kept with their saved
 * workouts (myworkouts.ts); this file only knows which one is on which day.
 */
export interface OwnDays {
  /** one date, by YYYY-MM-DD: the id of a saved workout. '' = nothing of theirs on that date, also not the weekly one. */
  once?: Record<string, string>
  /** every week, by weekday (0 = Monday), from a date on */
  weekly?: Record<string, { id: string; from: string }>
  /** from this date on, days without a workout of theirs are rest days. Without it they keep the app's workout. */
  only?: string
  /** lists they are still typing, by date, so closing the app loses nothing */
  typing?: Record<string, DDay>
}
/** A workout of theirs on one day of a week, for planWeek. */
export interface OwnDay extends CustomDay { once?: boolean }

const isDate = (s: string) => /^\d{4}-\d{2}-\d{2}$/.test(s)
/** The list of a day, by the id in the week: from their own plan, or one of their saved workouts. */
export const listOf = (plan: CustomPlan | undefined, saved: SavedWorkout[], id: string | undefined): DDay | undefined => customDayFor(plan, id) ?? (id ? saved.find((w) => w.id === id) : undefined)
/** Which of their workouts is on this date, if any. */
export function ownOn(o: OwnDays | undefined, list: SavedWorkout[], date: string): { w: SavedWorkout; once: boolean } | undefined {
  const one = o?.once?.[date], find = (id: string | undefined) => readyOnes(list).find((w) => w.id === id)
  if (one === '') return undefined
  const w = find(one)
  if (w) return { w, once: true }
  const x = o?.weekly?.[weekdayIndex(parseYmd(date))], every = x && date >= x.from ? find(x.id) : undefined
  return every && { w: every, once: false }
}
const hasWeekly = (o: OwnDays | undefined, list: SavedWorkout[]) => Object.values(o?.weekly ?? {}).some((x) => readyOnes(list).some((w) => w.id === x.id))
/** Their workouts in the week that starts on `key`, and the weekdays that are rest because they only do their own. */
export function ownWeek(o: OwnDays | undefined, list: SavedWorkout[], key: string): { own: OwnDay[]; ownRest: number[] } {
  const dates = [0, 1, 2, 3, 4, 5, 6].map((d) => ymd(addDays(parseYmd(key), d))), only = hasWeekly(o, list) ? o?.only : undefined
  const own = dates.flatMap((date, day): OwnDay[] => { const x = ownOn(o, list, date); return x ? [{ day, id: x.w.id, name: x.w.name, groups: groupsOfExercises(lifts(x.w).map((l) => l.exId)), ...(x.once ? { once: true } : {}) }] : [] })
  return { own, ownRest: only ? dates.flatMap((d, day) => (d >= only && !own.some((x) => x.day === day) ? [day] : [])) : [] }
}

// ---- reading what they type ---------------------------------------------------------------------
/** Words people use for a move that has another name in our library, best first. */
const COMMON: Record<string, string[]> = {
  crunch: ['crunch'], lunge: ['walking-lunge', 'reverse-lunge'], 'step up': ['step-up'], stepup: ['step-up'],
}
const CARDIO = /\b(tread ?mill|run(ning)?|jog(ging)?|walk(ing)?|bike|biking|cycl(e|ing)|elliptical|stair ?(master|climber|s)|row(ing)? machine|rower|jump(ing)? rope|swim(ming)?|sprints?|cardio|stretch(ing|es)?)\b/i
const FILLER = /^(?:and|then|next|also|finally|of|reps?|some|do|doing|a|an|i(?:'|’)?m (?:going to|gonna)(?: do)?|i (?:will|want to)(?: do)?)\s+/i
const clean = (s: string) => { let t = s.trim(), was = ''; while (t !== was) { was = t; t = t.replace(FILLER, '').trim() } return t.replace(/\s+(?:at|for|with|of|by)$/i, '').trim() }

export interface Typed { item: DItem; /** a move our library does not have: kept as theirs */ own?: Exercise; /** library moves it could be. We ask, and never swap by ourselves. */ close?: string[] }

const known = (name: string, owned: Equipment[]) => matchExercise(name, owned).kind !== 'none'
/** "bench 3x10, squats and curls" is three moves. "Clean and jerk" is one. */
export function splitMoves(text: string, owned: Equipment[] = []): string[] {
  const parts = text.split(/\n|;|•|,(?!\d)|\bthen\b/i).map((s) => s.replace(/^\s*(?:\d{1,2}[.)]\s+|[-*–]\s*)/, '').trim()).filter((s) => /[a-z]/i.test(s))
  const cut = (s: string): string[] => {
    const m = [...s.matchAll(/\s+(?:and|&|\+)\s+/gi)]
    if (!m.length || matchExercise(clean(extract(s).rest), owned).kind === 'exact') return [s]
    for (const x of m) {
      const a = s.slice(0, x.index), b = s.slice(x.index + x[0].length), name = (t: string) => clean(extract(t).rest)
      if ((known(name(a), owned) || CARDIO.test(a)) && (known(name(b), owned) || CARDIO.test(b) || /\d/.test(b))) return [...cut(a), ...cut(b)]
    }
    return [s]
  }
  return parts.flatMap(cut).slice(0, 40)
}

/** One move in their own words: the name, and the sets, reps, weight or minutes when they say them. */
export function readMove(text: string, units: Units, owned: Equipment[] = []): Typed | undefined {
  const t = text.replace(/(\d)\s*by\s*(\d)/gi, '$1 x $2'), f = extract(t, units)
  let name = clean(f.rest), { weight, repsMin, repsMax } = f
  // "bench 225" is a weight, "push-ups 20" is reps
  const end = f.sets === undefined && f.seconds === undefined && /^(.*[a-z)])\s+(\d{1,4})$/i.exec(name)
  if (end) {
    const n = Number(end[2]), heavy = n >= (units === 'metric' ? 31 : 45)
    name = end[1].trim()
    if (heavy && !weight) weight = extract(`x ${n} ${units === 'metric' ? 'kg' : 'lb'}`).weight
    else if (!heavy && n > 0) repsMin = repsMax = n
  }
  name = name.slice(0, 60)
  if (!/[a-z]/i.test(name)) return undefined
  const common = COMMON[name.toLowerCase().replace(/[^a-z]+/g, ' ').replace(/(es|s)$/, '').trim()] ?? COMMON[name.toLowerCase().replace(/[^a-z]+/g, ' ').replace(/s$/, '').trim()]
  const m = common ? { kind: 'exact' as const, id: common.find((id) => owned.includes(getExercise(id).equipment)) ?? common[common.length - 1] } : matchExercise(name, owned)
  const cap = name[0].toUpperCase() + name.slice(1)
  if (m.kind !== 'exact' && f.sets === undefined && repsMin === undefined && (f.seconds !== undefined || CARDIO.test(name))) {
    return { item: { type: 'move', id: uid('m'), name: cap, seconds: Math.min(7200, Math.max(5, f.seconds ?? 600)), ...(f.speed ? { speed: f.speed } : {}), ...(f.incline ? { incline: f.incline } : {}) } }
  }
  const own = m.kind === 'exact' ? undefined : makeOwnExercise(name), id = m.kind === 'exact' ? m.id : own!.id
  const hold = !own && isHold(getExercise(id)), secs = f.setSeconds ?? f.seconds
  if (hold && secs) repsMin = repsMax = Math.min(200, secs)
  const hi = repsMax ?? repsMin
  // a move of their own has no weights of ours to round to, so what they typed stays as a note
  const note = own && weight?.kind === 'fixed' ? /\d[\d.,]*\s*(?:lbs?|pounds?|kgs?|kilos?)?\b(?=\D*$)/i.exec(text)?.[0].trim() : undefined
  const over = {
    ...(f.sets ? { sets: Math.min(20, f.sets) } : {}), ...(repsMin ? { repsMin, repsMax: hi } : {}), ...(weight && !own ? { weight } : {}),
    ...(f.amrap ? { amrap: true } : {}), ...(f.maxKg ? { maxKg: f.maxKg } : {}), ...(secs ? { workSec: Math.min(3600, secs) } : {}), ...(note ? { note } : {}),
  }
  const item = newLift(id, own ? { repsMin: 8, repsMax: 12, ...over } : over)
  return { item, ...(own ? { own } : {}), ...(m.kind === 'close' ? { close: [m.id, ...m.others].slice(0, 3) } : {}) }
}
export const readMoves = (text: string, units: Units, owned: Equipment[] = []): Typed[] => splitMoves(text, owned).flatMap((s) => readMove(s, units, owned) ?? [])

const blockOf = (it: DItem): DBlock => ({ id: uid('b'), part: 'workout', kind: it.type === 'move' ? 'timed' : 'straight', items: [it] })
/** Put them at the end, in the order they said them. A move that is there already is not added twice. */
export function addItems(d: DDay, items: DItem[]): { day: DDay; twice: string[] } {
  const have = new Set(lifts(d).map((l) => l.exId)), twice: string[] = [], out: DBlock[] = []
  for (const it of items) {
    if (it.type === 'lift') { if (have.has(it.exId)) { twice.push(it.exId); continue } if (have.size >= 40) break; have.add(it.exId) }
    out.push(blockOf(it))
  }
  const at = d.blocks.findIndex((b) => b.part === 'cooldown'), blocks = [...d.blocks]
  blocks.splice(at < 0 ? blocks.length : at, 0, ...out)
  return { day: { ...d, blocks }, twice }
}
/** "Did you mean Barbell row?" Yes: the library move takes its place, with the sets and reps they typed. */
export function meant(d: DDay, itemId: string, exId: string): DDay {
  if (lifts(d).some((l) => l.exId === exId && l.id !== itemId)) return tidyBlocks({ ...d, blocks: d.blocks.map((b) => ({ ...b, items: b.items.filter((i) => i.id !== itemId) })) })
  return { ...d, blocks: d.blocks.map((b) => ({ ...b, items: b.items.map((i) => (i.id === itemId && i.type === 'lift' ? { ...i, exId } : i)) })) }
}

// ---- the days -------------------------------------------------------------------------------------
/** The next 7 dates they can fill in. A workout that is going or done today is left alone. */
export const daysToFill = (today: string, started: boolean): string[] => Array.from({ length: 7 }, (_, i) => ymd(addDays(parseYmd(today), i + (started ? 1 : 0))))
const WEEKDAY = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday']
export const dayName = (date: string): string => WEEKDAY[weekdayIndex(parseYmd(date))]

/** A name nobody has to think of: "Tuesday workout", and a number when that is taken. */
export function autoName(date: string, list: SavedWorkout[], except?: string): string {
  const base = `${dayName(date)} workout`
  for (let n = 1; ; n++) { const name = (n === 1 ? base : `${base} ${n}`).slice(0, NAME_MAX); if (!nameTaken(list, name, except)) return name }
}
const KEEP_DAYS = 30
const drop = <T,>(r: Record<string, T> | undefined, k: string): Record<string, T> => Object.fromEntries(Object.entries(r ?? {}).filter(([x]) => x !== k))
/** Everything that changes when a workout goes on a day. `was` is the saved workout the list was opened from. */
export function putOnDay(o: OwnDays | undefined, list: SavedWorkout[], x: { date: string; day: DDay; every: boolean; was?: string; now: number; today: string }): { own: OwnDays; list: SavedWorkout[]; w: SavedWorkout } {
  const wd = String(weekdayIndex(parseYmd(x.date))), old = list.find((w) => w.id === x.was && w.at > 0)
  const users = (id: string) => [...Object.entries(o?.once ?? {}).filter(([d, v]) => v === id && d !== x.date && d >= x.today).map(([d]) => d), ...Object.entries(o?.weekly ?? {}).filter(([d, v]) => v.id === id && !(d === wd && x.every)).map(([d]) => d)]
  const { weekday: _w, ...day } = x.day
  void _w
  let w: SavedWorkout, next = list
  if (old && sameWorkout(old, day)) w = old
  else if (old?.auto && !users(old.id).length) { w = { ...day, id: old.id, name: old.name, at: x.now, auto: true }; next = list.map((y) => (y.id === w.id ? w : y)) }
  else { w = { ...day, id: uid('w'), name: autoName(x.date, list), at: x.now, auto: true }; next = [...list, w] }
  const once = x.every ? drop(o?.once, x.date) : { ...o?.once, [x.date]: w.id }
  const weekly = x.every ? { ...o?.weekly, [wd]: { id: w.id, from: x.date } } : o?.weekly
  const own = { ...o, once, weekly, typing: drop(o?.typing, x.date) }
  return { own: tidyOwn(own), list: forget(own, next, x.today), w }
}
/** Take it off: this date only, or every week. The app's own plan is back on that day. */
export function takeOff(o: OwnDays | undefined, date: string, every: boolean): OwnDays {
  const wd = String(weekdayIndex(parseYmd(date))), weekly = o?.weekly?.[wd]
  const own = every ? { ...o, once: drop(o?.once, date), weekly: drop(o?.weekly, wd) } : { ...o, once: weekly && date >= weekly.from ? { ...o?.once, [date]: '' } : drop(o?.once, date) }
  return tidyOwn({ ...own, typing: drop(o?.typing, date) })
}
function tidyOwn(o: OwnDays): OwnDays {
  const some = <T,>(r: Record<string, T> | undefined) => (r && Object.keys(r).length ? r : undefined), once = some(o.once), weekly = some(o.weekly), typing = some(o.typing)
  return { ...(once ? { once } : {}), ...(weekly ? { weekly } : {}), ...(o.only && weekly ? { only: o.only } : {}), ...(typing ? { typing } : {}) }
}
/** Ones we named ourselves for a single day leave My workouts after a month, so the list stays short. What they did stays in the history. */
function forget(o: OwnDays, list: SavedWorkout[], today: string): SavedWorkout[] {
  const since = ymd(addDays(parseYmd(today), -KEEP_DAYS)), since2 = parseYmd(since).getTime()
  const used = new Set([...Object.entries(o.once ?? {}).filter(([d]) => d >= since).map(([, id]) => id), ...Object.values(o.weekly ?? {}).map((x) => x.id)])
  return list.filter((w) => !w.auto || w.edit || used.has(w.id) || w.at >= since2)
}

const obj = (x: unknown): Record<string, unknown> => (typeof x === 'object' && x !== null && !Array.isArray(x) ? x as Record<string, unknown> : {})
export function cleanOwnDays(raw: unknown): OwnDays | undefined {
  const r = obj(raw), id = (x: unknown): x is string => typeof x === 'string' && x.length <= 40
  const once = Object.fromEntries(Object.entries(obj(r.once)).filter((x): x is [string, string] => isDate(x[0]) && id(x[1])).sort(([a], [b]) => (a < b ? -1 : 1)).slice(-120))
  const weekly = Object.fromEntries(Object.entries(obj(r.weekly)).flatMap(([d, v]) => { const x = obj(v); return /^[0-6]$/.test(d) && id(x.id) && x.id && typeof x.from === 'string' && isDate(x.from) ? [[d, { id: x.id, from: x.from }]] : [] }))
  const typing = Object.fromEntries(Object.entries(obj(r.typing)).filter(([d]) => isDate(d)).sort(([a], [b]) => (a < b ? -1 : 1)).slice(-7).flatMap(([d, v]) => { const day = sanitizeCustomPlan({ days: [v] })?.days[0]; return day ? [[d, day]] : [] }))
  const out = tidyOwn({ once, weekly, typing, ...(typeof r.only === 'string' && isDate(r.only) ? { only: r.only } : {}) })
  return Object.keys(out).length ? out : undefined
}
