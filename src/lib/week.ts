import { liftDays, weeklySchedule, type PlanDay, type Split } from './plan'
import type { CustomDay } from './plandraft'
import type { OwnDay } from './ownday'
import { IN_SEASON_SETS, deloadSets } from './program'
import { volumeFor } from './season'
import type { SportPick } from './sportplan'
import { placeCardio } from './cardio'
import { goodSlots, groupsOfFocus, overlap, placeWorkouts, type Group, type RestChoice, type Slot } from './restdays'
import { GENTLE_WEEKS, isHeavyBeginner, stepGoal } from './nutrition'
import type { BodyFocus, Goal, Level } from './types'

/** `hard`: tough, but there was more left. A note, like every one but a Spent day they asked for. */
export type Feel = 'fresh' | 'okay' | 'hard' | 'spent'
export interface ActivityLog { id: string; date: string; activity: string; mins?: number; feel: Feel; /** a lift done outside the app */ lift?: LiftLog; /** not a lift, but they count it as a workout */ workout?: boolean
  /** false = only a note. Spent changes the plan only when the person tapped "I'm spent today" (older logs have no value and still count). */ adjust?: boolean }
/** Does this log change the plan? Only a Spent day they asked for. */
export const changesPlan = (l: Pick<ActivityLog, 'feel' | 'adjust'>): boolean => l.feel === 'spent' && l.adjust !== false
export interface LiftLog {
  /** "Upper", "Full body" or the muscles they picked */
  what: string
  groups: Group[]
  /** it counts as the workout planned that day, so that one is done and never missed */
  counts?: boolean
  exercises?: { exId: string; sets: { reps: number; kg: number }[] }[]
}
/** Saved at the Sunday check-in for one week. */
export interface WeekOverride { /** older check-ins only, no longer used */ sportsDays?: number[]; kcalAdjust: number; acceptedAt: number; /** the days off picked for this week only */ rest?: RestChoice }

export const SPENT_KCAL = 200
export const SPENT_PROTEIN = 10
export const SPENT_WEEK_KCAL = 150

const pad = (n: number) => String(n).padStart(2, '0')
export const ymd = (d: Date) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`
export const parseYmd = (s: string) => { const [y, m, d] = s.split('-').map(Number); return new Date(y, m - 1, d) }
export const addDays = (d: Date, n: number) => new Date(d.getFullYear(), d.getMonth(), d.getDate() + n)
/** 0 = Monday ... 6 = Sunday */
export const weekdayIndex = (d: Date) => (d.getDay() + 6) % 7
export const weekStart = (d: Date) => addDays(d, -weekdayIndex(d))
export const weekKey = (d: Date) => ymd(weekStart(d))

export function logsInWeek(logs: ActivityLog[], key: string): ActivityLog[] {
  const end = ymd(addDays(parseYmd(key), 7))
  return logs.filter((l) => l.date >= key && l.date < end)
}

/** Weekly calorie change from last week's logs: two or more Spent days means +150 kcal a day. */
export function weeklyKcalAdjust(lastWeek: ActivityLog[]): { kcal: number; why: string } {
  const spent = lastWeek.filter(changesPlan).length
  if (spent >= 2) return { kcal: SPENT_WEEK_KCAL, why: `You logged ${spent} Spent days last week, so you burned more than planned. +${SPENT_WEEK_KCAL} kcal a day this week.` }
  if (lastWeek.length === 0) return { kcal: 0, why: 'No activity logged last week, so no change.' }
  return { kcal: 0, why: `You logged ${lastWeek.length} ${lastWeek.length === 1 ? 'session' : 'sessions'} and ${spent} felt Spent. Fewer than 2 Spent days, so no change.` }
}

export interface PlanProfile {
  goal?: Goal
  weightKg?: number
  heightCm?: number
  level: Level
  daysPerWeek: number
  focus?: BodyFocus
  /** days they can usually work out (0 = Mon). Missing means any day. */
  availableDays?: number[]
  age?: number
  sport?: SportPick | null
}

export interface DayPlan extends PlanDay {
  date: string
  shrunk: boolean
  spent: boolean
  movedFrom?: number
  movedTo?: number
  kcal: number
  protein: number
  /** a day they said they can not train */
  off?: boolean
  /** off because it is a holiday. They can still pick it. */
  holiday?: boolean
  /** a lift they logged by hand counts as this day's workout */
  doneBy?: string
  /** fat-loss goal: daily step goal */
  steps?: number
}

export interface WeekInput {
  profile: PlanProfile
  /** Monday of the week, YYYY-MM-DD */
  key: string
  baseKcal: number
  baseProtein: number
  logs: ActivityLog[]
  kcalAdjust?: number
  /** every 5th week: same exercises, fewer sets */
  deload?: boolean
  /** the user moved a workout from one weekday to another (0 = Mon) */
  moves?: { from: number; to: number }[]
  /** program week number (1 = first week), used for the step goal and joint-friendly start */
  weekNo?: number
  /** the person's own plan: which of their days fall on which weekday. Replaces the automatic schedule. */
  customDays?: CustomDay[]
  /** this week's rest days. Falls back to the usual ones. */
  rest?: RestChoice
  /** dates with a workout already started or done in the app: those days are never changed */
  doneDates?: string[]
  /** fat loss, from the weekly check: cardio days more or fewer, and extra daily steps */
  cardioAdj?: number
  stepsAdj?: number
  /** workouts they typed in for a day (ownday.ts). They take the place of what was planned there. */
  own?: OwnDay[]
  /** weekdays that are rest, because they only do their own workouts */
  ownRest?: number[]
  /** weekdays (0 = Monday) that are off because of a holiday */
  holidays?: number[]
}

const hasLift = (d: DayPlan) => d.focus !== 'Rest'
/** The muscle groups a planned day trains. */
export const groupsOfDay = (d: Pick<DayPlan, 'focus' | 'groups'>): Group[] => (d.focus === 'Rest' ? [] : d.groups ?? groupsOfFocus(d.focus))
type Work = Pick<DayPlan, 'focus' | 'sets' | 'light' | 'label' | 'custom' | 'groups' | 'merged' | 'shrunk'>
const workOf = (d: DayPlan): Work => ({ focus: d.focus, sets: d.sets, light: d.light, label: d.label, custom: d.custom, groups: d.groups, merged: d.merged, shrunk: d.shrunk })
const NO_WORK: Work = { focus: 'Rest', sets: {}, light: undefined, label: undefined, custom: undefined, groups: undefined, merged: undefined, shrunk: false }

/** Two or more workouts on one day. Which exercises stay is decided when the workout is built. */
function joinWork(list: Work[], index: (k: number) => number, src: number[]): Work {
  if (list.length === 1) return list[0]
  const sets: DayPlan['sets'] = {}
  for (const w of list) for (const [r, n] of Object.entries(w.sets)) sets[r as 'upper'] = Math.max(sets[r as 'upper'] ?? 0, n as number)
  const names = [...new Set(list.map((w) => w.label ?? w.focus))]
  return {
    focus: 'Full body', sets, light: undefined, label: names.join(' + '), custom: undefined, shrunk: false,
    groups: [...new Set(list.flatMap((w) => groupsOfDay(w)))],
    merged: list.map((w, k) => ({ focus: w.focus as Exclude<Work['focus'], 'Rest'>, index: index(src[k]), ...(w.custom ? { custom: w.custom } : {}) })),
  }
}

/** The days left over from the ones they can train on. Nothing picked counts as any day. */
export const blockedFrom = (available: readonly number[]): number[] => (available.length ? [0, 1, 2, 3, 4, 5, 6].filter((d) => !available.includes(d)) : [])

export interface RestPreview { slots: Slot[]; n: number; clash: boolean; short: number; open: number }
/** Where the week's workouts go with these rest days. Used by the picker, and saved when the person accepts. */
export function previewRest(i: Omit<WeekInput, 'rest'>, blocked: number[], mode: RestChoice['mode'], from = 0, current?: RestChoice): RestPreview {
  const plain = planWeek({ ...i, rest: { blocked: [] }, moves: [], logs: [], holidays: [], own: [], ownRest: [] })
  const work = plain.days.filter(hasLift)
  const base = work.map((d) => d.day)
  const groups = work.map(groupsOfDay)
  // changing the middle of a week starts from where the workouts are now
  const was = current?.blocked ?? blockedFrom(i.profile.availableDays ?? [])
  const now = from === 0 ? undefined : current && goodSlots(current, work.length) ? current.slots
    : was.length ? placeWorkouts({ work: groups, base, blocked: was, mode: current?.mode }).slots
    : base.map((day, k) => ({ day, src: [k] }))
  const p = placeWorkouts({ work: groups, base, blocked, mode, from, ...(now ? { current: now } : {}) })
  return { ...p, n: work.length, open: [0, 1, 2, 3, 4, 5, 6].filter((d) => d >= from && !blocked.includes(d)).length }
}

export function planWeek(i: WeekInput): { split: Split; days: DayPlan[]; notes: string[] } {
  const p = i.profile
  const cut = p.goal === 'cut'
  const weekNo = i.weekNo ?? 1
  const heavy = cut && p.weightKg !== undefined && p.heightCm !== undefined && isHeavyBeginner({ level: p.level, weightKg: p.weightKg, heightCm: p.heightCm })
  const gentle = heavy && weekNo <= GENTLE_WEEKS
  const { split, week } = weeklySchedule(p.level, liftDays(p), { focus: p.focus, cut, gentle })
  const start = parseYmd(i.key)
  const adj = i.kcalAdjust ?? 0
  const days: DayPlan[] = week.map((d) => ({
    ...d, date: ymd(addDays(start, d.day)), shrunk: false, spent: false,
    kcal: i.baseKcal + adj, protein: i.baseProtein,
    ...(cut ? { steps: stepGoal({ heavyBeginner: heavy, week: weekNo }) + (i.stepsAdj ?? 0) } : {}),
  }))
  if (i.customDays?.length) {
    for (const d of days) {
      const c = i.customDays.find((x) => x.day === d.day)
      if (c) Object.assign(d, { focus: 'Full body' as const, sets: { upper: 3, lower: 3 }, light: undefined, cardio: undefined, label: c.name, custom: c.id, groups: c.groups })
      else Object.assign(d, { focus: 'Rest' as const, sets: {}, light: undefined, label: undefined, custom: undefined })
    }
  }
  const notes: string[] = []
  // a joined day's or own day's muscles, so neighbours can be compared
  const rest = i.rest ?? (p.availableDays ? { blocked: blockedFrom(p.availableDays) } : undefined)
  if (rest?.blocked.length || rest?.slots) {
    const work = days.filter(hasLift)
    const n = work.length
    const good = goodSlots(rest, n)
    const base = work.map((d) => d.day)
    const placed = good ? undefined : placeWorkouts({ work: work.map(groupsOfDay), base, blocked: rest.blocked, mode: rest.mode })
    const slots = good ? rest.slots! : placed!.slots
    const list = work.map(workOf)
    const sameBefore = (k: number) => list.slice(0, k).filter((w) => w.focus === list[k].focus).length
    for (const d of days) { Object.assign(d, NO_WORK); if (rest.blocked.includes(d.day)) d.off = true }
    for (const s of slots) {
      Object.assign(days[s.day], joinWork(s.src.map((k) => list[k]), sameBefore, s.src))
      if (s.src.length === 1 && base[s.src[0]] !== s.day) days[s.day].movedFrom = base[s.src[0]]
    }
    if (cut) {
      for (const d of days) d.cardio = undefined
      const free = days.filter((d) => !hasLift(d) && !d.off).map((d) => d.day)
      for (const c of placeCardio(free, { intervals: p.level !== 'new' && !gentle })) days[c.day].cardio = c.kind
    }
    const moved = slots.filter((s) => s.src.length === 1 && base[s.src[0]] !== s.day)
    if (moved.length) notes.push(`Around the days you are available, we moved ${moved.map((s) => `${days[base[s.src[0]]].name}'s workout to ${days[s.day].name}`).join(', ')}.`)
    if (slots.some((s) => s.src.length > 1)) notes.push(`Your ${n} workouts fit into ${slots.length} this week. The big lifts of each one stay, and smaller exercises are dropped.`)
    else if (slots.length < n) notes.push(`This week has ${slots.length} of your ${n} workouts, because you are available on fewer days. The others are not missed.`)
  }
  // a workout they typed in for a day goes on that day. A weekly one stays away from days they said they can not train this week.
  const put = (i.own ?? []).filter((o) => o.once || !i.rest?.blocked.includes(o.day))
  for (const d of i.ownRest ?? []) Object.assign(days[d], { ...NO_WORK, movedFrom: undefined, movedTo: undefined })
  for (const o of put) Object.assign(days[o.day], { ...NO_WORK, focus: 'Full body' as const, sets: { upper: 3, lower: 3 }, cardio: undefined, label: o.name, custom: o.id, groups: o.groups, off: undefined, movedFrom: undefined, movedTo: undefined })
  const fixed = new Set(put.filter((o) => o.once).map((o) => o.day))
  // a holiday is a day off. Its workout goes to a later free day of the week, or is left out, and never counts as missed.
  const party = (i.holidays ?? []).filter((d) => !fixed.has(d) && !i.moves?.some((m) => m.to === d || m.from === d) && !i.doneDates?.includes(days[d].date) && !i.logs.some((l) => l.date === days[d].date && l.lift?.counts))
  for (const d of party) Object.assign(days[d], { off: true, holiday: true, cardio: undefined })
  for (const d of party) {
    const day = days[d]
    if (!hasLift(day)) continue
    const mine = groupsOfDay(day), free = days.filter((t) => t.day > d && !hasLift(t) && !t.off)
    const t = free.find((x) => [x.day - 1, x.day + 1].every((n) => n > 6 || n === d || !overlap(groupsOfDay(days[n]), mine))) ?? free[0]
    if (t) {
      Object.assign(t, { ...workOf(day), movedFrom: d, cardio: undefined })
      notes.push(`${day.name} is a holiday and a day off, so that workout moved to ${t.name}.`)
    } else notes.push(`${day.name} is a holiday and a day off. No day is left this week for that workout, so it is left out. It does not count as missed.`)
    Object.assign(day, { ...NO_WORK, movedFrom: undefined, movedTo: t?.day })
  }
  if (cut && i.cardioAdj) {
    const has = days.filter((d) => d.cardio)
    // the short interval session goes first, then the last easy one
    if (i.cardioAdj < 0) for (const d of [...has].sort((a, b) => Number(a.cardio === 'zone2') - Number(b.cardio === 'zone2') || b.day - a.day).slice(0, -i.cardioAdj)) d.cardio = undefined
    else for (const d of days.filter((x) => !hasLift(x) && !x.off && !x.cardio).slice(0, i.cardioAdj)) d.cardio = 'zone2'
  }
  if (i.deload) {
    for (const d of days) d.sets = Object.fromEntries(Object.entries(d.sets).map(([r, n]) => [r, deloadSets(n as number)]))
    notes.push('Deload week: same exercises, but about 60% of the sets (2 sets each), so your body can catch up.')
  }
  // in season the workouts are shorter. The days stay where they are.
  if (!i.customDays?.length) {
    const less = days.filter((d) => hasLift(d) && volumeFor(p, d.date) === 'less')
    for (const d of less) d.sets = Object.fromEntries(Object.entries(d.sets).map(([r, n]) => [r, Math.min(IN_SEASON_SETS, n as number)]))
    if (less.length) notes.push('In season: 2 sets of each exercise at your normal weight. That keeps your strength and saves your legs for games.')
  }
  for (const m of i.moves ?? []) {
    const a = days[m.from], b = days[m.to]
    if (!a || !b || a.focus === 'Rest' || b.focus !== 'Rest') continue
    Object.assign(b, { ...workOf(a), movedFrom: m.from, cardio: undefined })
    Object.assign(a, { ...NO_WORK, movedTo: m.to })
    notes.push(`You moved ${a.name}'s workout to ${b.name}.`)
  }
  if (adj) notes.push(`+${adj} kcal a day this week, from last week's activity logs.`)

  const logged = new Set(logsInWeek(i.logs, i.key).map((l) => weekdayIndex(parseYmd(l.date))))
  for (const l of logsInWeek(i.logs, i.key)) if (!l.lift && l.activity) days[weekdayIndex(parseYmd(l.date))].busy = true
  const taken = (d: number) => logged.has(d) || !!days[d].off
  const lifts = i.logs.filter((l) => l.lift)
  for (const l of logsInWeek(lifts, i.key)) {
    const d = days[weekdayIndex(parseYmd(l.date))]
    if (l.lift!.counts && hasLift(d)) { d.doneBy = l.lift!.what; notes.push(`You lifted on ${d.name} (${l.lift!.what}), and it counts as that day's workout.`) }
  }

  const spentDays = [...new Set(logsInWeek(i.logs, i.key).filter(changesPlan).map((l) => weekdayIndex(parseYmd(l.date))))].sort((a, b) => a - b)
  for (const d of spentDays) {
    const day = days[d]
    day.spent = true
    day.kcal += SPENT_KCAL
    day.protein += SPENT_PROTEIN
    const extra = `+${SPENT_KCAL} kcal and +${SPENT_PROTEIN} g protein on ${day.name}`
    if (!hasLift(day) || day.doneBy || i.doneDates?.includes(day.date)) { notes.push(`You felt Spent on ${day.name}: ${extra}.`); continue }

    // move the workout to the next free day: not a day they logged something, then not next to another lifting day
    const free = (t: number) => days[t].focus === 'Rest' && !taken(t)
    const apart = (t: number) => !(t - 1 > d && hasLift(days[t - 1])) && !(t < 6 && hasLift(days[t + 1]))
    let target = -1
    for (let t = d + 1; t < 7 && target < 0; t++) if (free(t) && apart(t)) target = t
    for (let t = d + 1; t < 7 && target < 0; t++) if (free(t)) target = t

    if (target >= 0) {
      const t = days[target]
      Object.assign(t, { ...workOf(day), movedFrom: d, cardio: undefined })
      Object.assign(day, { ...NO_WORK, movedTo: target })
      notes.push(`You felt Spent on ${day.name}: moved that workout to ${t.name}, and ${extra}.`)
    } else {
      day.sets = Object.fromEntries(Object.entries(day.sets).map(([r, n]) => [r, Math.min(2, n as number)]))
      day.shrunk = true
      notes.push(`You felt Spent on ${day.name} and there is no free day left this week, so that workout shrinks to 2 sets. ${extra}.`)
    }
  }

  // never the same muscles hard the day after a lift they logged by hand
  for (const l of lifts) {
    const next = ymd(addDays(parseYmd(l.date), 1))
    const day = days.find((d) => d.date === next)
    if (!day || !hasLift(day) || day.doneBy || i.doneDates?.includes(next) || !overlap(groupsOfDay(day), l.lift!.groups)) continue
    const why = `You lifted ${l.lift!.what.toLowerCase()} the day before`
    const mine = groupsOfDay(day)
    const clear = (t: number, g: Group[], skip: number) => [t - 1, t + 1].every((x) => x < 0 || x > 6 || x === skip || !overlap(groupsOfDay(days[x]), g))
    const later = days.filter((t) => t.day > day.day)
    const free = later.find((t) => !hasLift(t) && !taken(t.day) && clear(t.day, mine, day.day)) ?? later.find((t) => !hasLift(t) && !taken(t.day))
    const trade = later.find((t) => hasLift(t) && !t.doneBy && !i.doneDates?.includes(t.date) && !overlap(groupsOfDay(t), l.lift!.groups))
    if (free) {
      Object.assign(free, { ...workOf(day), movedFrom: day.day, cardio: undefined })
      Object.assign(day, { ...NO_WORK, movedTo: free.day })
      notes.push(`${why}, so ${day.name}'s workout moved to ${free.name}. Muscles need a day or two before they work hard again.`)
    } else if (trade) {
      const a = workOf(day), b = workOf(trade)
      Object.assign(day, b); Object.assign(trade, a)
      notes.push(`${why}, so ${day.name} and ${trade.name} swapped workouts. Muscles need a day or two before they work hard again.`)
    } else {
      day.shrunk = true
      day.sets = Object.fromEntries(Object.entries(day.sets).map(([r, n]) => [r, Math.min(2, n as number)]))
      notes.push(`${why} and there is no free day left, so ${day.name} is lighter: 2 sets of each exercise.`)
    }
  }
  return { split, days, notes }
}

/** Workouts the user moved (from date -> to date), as weekday pairs for one week. */
export function movesForWeek(moves: Record<string, string>, key: string): { from: number; to: number }[] {
  const start = parseYmd(key)
  const inWeek = (d: string) => d >= key && d < ymd(addDays(start, 7))
  return Object.entries(moves)
    .filter(([from, to]) => inWeek(from) && inWeek(to))
    .map(([from, to]) => ({ from: weekdayIndex(parseYmd(from)), to: weekdayIndex(parseYmd(to)) }))
}
