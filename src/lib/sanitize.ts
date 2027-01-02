import { cleanAllNumbers, cleanTracker } from './tracker'
import { cleanSore } from './sore'
import { cleanFeels, cleanRecoveryRun } from './recovery'
import { cleanVest } from './vest'
import { cleanGoals } from './mygoals'
import { cleanSaved } from './myworkouts'
import { ALL_TASTES } from '../data/tastes'
import { cleanTrainTimes } from './traintimes'
import { cleanForm } from './form'
import { cleanNotes } from './feedback'
import { cleanSport } from './sportplan'
import { cleanResults } from './results'
import { cleanFull } from './fullplan'
import { cleanSeen } from './milestones'
import { GOALS, withGoal } from './goals'
/**
 * Saved data can be damaged (an old version, a bad import, a browser glitch).
 * This keeps everything that is valid and drops only what would crash the app.
 */
import { sanitizeCustomPlan } from './plandraft'
import { hasExercise } from '../data/exercises'
import { isGearId } from './equipment'
import { cleanChecks, cleanMeasures } from './daycheck'
import { cleanFood } from './food'
import { cleanPath } from './path'
import { cleanAbs, cleanAbsPrefs } from './abs'
import { cleanAbsDraft, cleanMyAbs } from './myabs'
import { cleanHealth } from './health'
import { cleanDaily, cleanTuning } from './tuning'
import { cleanAllergies } from './allergens'
import { cleanLook } from './look'
import { cleanScale } from './scale'
import { cleanTyped } from './typedmax'
import { cleanHelp } from '../data/help'
import { cleanPlanner } from './planner'
import { START_LABEL } from './start'
type Obj = Record<string, unknown>
const isObj = (v: unknown): v is Obj => typeof v === 'object' && v !== null && !Array.isArray(v)
const num = (v: unknown, min: number, max: number): number | undefined => (typeof v === 'number' && Number.isFinite(v) && v >= min && v <= max ? v : undefined)
const oneOf = <T extends string>(v: unknown, list: readonly T[]): T | undefined => (list.includes(v as T) ? (v as T) : undefined)
const strings = (v: unknown): string[] | undefined => (Array.isArray(v) ? v.filter((x): x is string => typeof x === 'string') : undefined)
const numbers = (v: unknown): number[] | undefined => (Array.isArray(v) ? v.filter((x): x is number => typeof x === 'number' && Number.isFinite(x) && x >= 0 && x <= 1000) : undefined)
const ymd = (v: unknown): v is string => typeof v === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(v) && !Number.isNaN(new Date(v + 'T00:00:00').getTime())

const realDate = (v: unknown): v is string => { if (!ymd(v)) return false; const [y, m, d] = v.split('-').map(Number); return new Date(y, m - 1, d).getDate() === d }

export function sanitizeProfile(raw: unknown): Obj {
  if (!isObj(raw)) return {}
  const out: Obj = { ...raw }
  const set = (k: string, v: unknown) => { if (v === undefined) delete out[k]; else out[k] = v }
  set('allergies', cleanAllergies(raw.allergies))
  set('sport', cleanSport(raw.sport))
  set('sex', oneOf(raw.sex, ['male', 'female'] as const))
  set('goal', oneOf(raw.goal, GOALS))
  set('level', oneOf(raw.level, ['new', 'beginner', 'intermediate', 'advanced'] as const))
  set('focus', oneOf(raw.focus, ['upper', 'lower', 'both'] as const))
  set('appetite', oneOf(raw.appetite, ['small', 'normal', 'big'] as const))
  set('eats', oneOf(raw.eats, ['all', 'fish', 'vegetarian', 'vegan'] as const))
  set('tastes', oneOf(raw.tastes, ['most', 'some'] as const))
  if ('foodsLiked' in raw) set('foodsLiked', strings(raw.foodsLiked)?.filter((x) => ALL_TASTES.some((t) => t.id === x)))
  set('budget', oneOf(raw.budget, ['low', 'medium', 'high'] as const))
  set('phone', oneOf(raw.phone, ['iphone', 'android', 'other'] as const))
  set('calendar', oneOf(raw.calendar, ['google', 'apple', 'outlook', 'none', 'other'] as const))
  set('remindCount', oneOf(raw.remindCount, ['morning', 'workouts', 'everything'] as const))
  set('age', num(raw.age, 10, 100))
  set('birth', realDate(raw.birth) ? raw.birth : undefined)
  set('heightCm', num(raw.heightCm, 100, 250))
  set('weightKg', num(raw.weightKg, 20, 400))
  set('daysPerWeek', num(raw.daysPerWeek, 1, 7))
  set('sessionMins', num(raw.sessionMins, 10, 240))
  set('meals', num(raw.meals, 1, 10))
  set('warmupMins', num(raw.warmupMins, 0, 30))
  set('workoutMins', num(raw.workoutMins, 10, 150))
  set('cooldownMins', num(raw.cooldownMins, 0, 20))
  for (const k of ['name', 'activityOther', 'dislikes', 'allergyOther', 'phoneOther', 'calendarOther', 'remindOther']) if (k in raw && typeof raw[k] !== 'string') delete out[k]
  for (const k of ['activeNow', 'dairyFree', 'checkTimes', 'teenPowder']) if (k in raw && typeof raw[k] !== 'boolean') delete out[k]
  for (const k of ['equipment', 'injuries', 'activities', 'remindMethods']) set(k, strings(raw[k]))
  for (const k of ['platesKg', 'dumbbellsKg', 'kettlebellsKg', 'availableDays']) set(k, numbers(raw[k]))
  for (const k of ['activeWhich', 'activeDays', 'activeMins', 'liftOnTop']) delete out[k] // questions we no longer ask
  if ('gear' in raw) set('gear', strings(raw.gear)?.filter(isGearId))
  if ('trainTimes' in raw) set('trainTimes', cleanTrainTimes(raw.trainTimes))
  set('trainAt', oneOf(raw.trainAt, ['gym', 'home', 'both'] as const))
  set('vestKg', num(raw.vestKg, 0, 50))
  set('ankleKg', num(raw.ankleKg, 0, 20))
  if (Array.isArray(out.availableDays)) out.availableDays = weekdays(out.availableDays)
  return withGoal(out)
}
const weekdays = (v: unknown): number[] => (Array.isArray(v) ? [...new Set(v.filter((d): d is number => Number.isInteger(d) && d >= 0 && d < 7))].sort((a, b) => a - b) : [])

/** The rest days saved for one week. Anything odd is dropped, and the app works the week out again. */
function cleanWeek(w: Obj): Obj {
  const out: Obj = { ...w }
  delete out.rest
  const r = w.rest
  if (!isObj(r)) return out
  const slots = Array.isArray(r.slots) ? r.slots.filter((x): x is Obj => isObj(x) && Number.isInteger(x.day) && Array.isArray(x.src)).map((x) => ({ day: x.day, src: (x.src as unknown[]).filter(Number.isInteger) })) : undefined
  out.rest = { blocked: weekdays(r.blocked), ...(r.mode === 'fit' || r.mode === 'first' ? { mode: r.mode } : {}), ...(slots && Number.isInteger(r.n) ? { slots, n: r.n } : {}) }
  return out
}
function cleanLog(l: Obj): Obj {
  const out: Obj = { ...l, activity: typeof l.activity === 'string' ? l.activity.slice(0, 60) : '', feel: oneOf(l.feel, ['fresh', 'okay', 'hard', 'spent'] as const) ?? 'okay' }
  delete out.lift
  if (typeof l.adjust !== 'boolean') delete out.adjust
  if (typeof l.workout !== 'boolean') delete out.workout
  const x = l.lift
  if (!isObj(x)) return out
  const groups = (strings(x.groups) ?? []).filter((g) => ['push', 'pull', 'legs'].includes(g))
  const exercises = Array.isArray(x.exercises) ? x.exercises.filter((e): e is Obj => isObj(e) && typeof e.exId === 'string' && hasExercise(e.exId) && Array.isArray(e.sets))
    .map((e) => ({ exId: e.exId, sets: (e.sets as unknown[]).filter((k): k is Obj => isObj(k) && num(k.reps, 1, 1000) !== undefined && num(k.kg, 0, 1000) !== undefined).map((k) => ({ reps: k.reps, kg: k.kg })) })).filter((e) => e.sets.length) : []
  out.lift = { what: typeof x.what === 'string' ? x.what.slice(0, 80) : 'Lifting', groups, ...(x.counts === true ? { counts: true } : {}), ...(exercises.length ? { exercises } : {}) }
  return out
}

const isSpot = (v: unknown) => v === 'spotter' || v === 'safety' || v === 'neither'
const kgMap = (v: unknown): Obj => plain(v, (k) => num(k, 0, 1000) !== undefined)
/** Partners are a nice extra: if anything about them makes no sense, the owner's workout goes on alone. */
function cleanCrew(c: unknown, nEx: number): Obj | undefined {
  if (!isObj(c) || !Array.isArray(c.people)) return undefined
  const people = c.people.filter((p): p is Obj => isObj(p) && typeof p.id === 'string' && typeof p.name === 'string').slice(0, 4)
  if (people.length < 1 || people[0].id !== 'me') return undefined
  const log = Array.isArray(c.log) ? c.log.filter((x) => isObj(x) && typeof x.p === 'string' && Number.isInteger(x.ex) && (x.ex as number) < nEx && fin(x.reps) && fin(x.kg) && fin(x.at)) : []
  const byPerson = (v: unknown) => Object.fromEntries(Object.entries(plain(v, isObj)).map(([k, m]) => [k, kgMap(m)]))
  return { people, spot: c.spot === true, log, kg: byPerson(c.kg), credit: byPerson(c.credit), ...(strings(c.later) ? { later: strings(c.later) } : {}), last: plain(c.last, fin), turns: Array.isArray(c.turns) ? c.turns.filter((t) => isObj(t) && fin(t.at)) : [] }
}
const PARTS = ['warmup', 'workout', 'cooldown']
const KINDS = ['straight', 'circuit', 'timed']
const fin = (v: unknown): v is number => typeof v === 'number' && Number.isFinite(v)

/** A saved workout layout is only kept when every block and item makes sense. Otherwise the default layout is rebuilt. */
function goodLayout(l: unknown, nEx: number): boolean {
  if (!isObj(l) || !Array.isArray(l.blocks)) return false
  return l.blocks.every((b) => isObj(b) && typeof b.id === 'string' && PARTS.includes(b.part as string) && KINDS.includes(b.kind as string) && fin(b.restSec) && fin(b.moveSec) &&
    (b.rounds === undefined || (fin(b.rounds) && b.rounds >= 1 && b.rounds <= 20)) &&
    Array.isArray(b.items) && b.items.every((it) => isObj(it) && (
      ((it.type === 'lift' || it.type === 'light') && Number.isInteger(it.ex) && (it.ex as number) >= 0 && (it.ex as number) < nEx) ||
      (it.type === 'move' && typeof it.name === 'string' && typeof it.id === 'string' && fin(it.seconds) && it.seconds >= 0 && it.seconds <= 7200))))
}

function cleanSession(x: Obj): Obj {
  const out: Obj = { ...x }
  const n = Array.isArray(x.exercises) ? x.exercises.length : 0
  if ('layout' in x && !goodLayout(x.layout, n)) delete out.layout
  if ('no' in x && !(Number.isInteger(x.no) && (x.no as number) > 1 && (x.no as number) < 10)) delete out.no
  if ('steps' in x) out.steps = plain(x.steps, (v) => v === 'done' || v === 'skipped')
  if ('later' in x) out.later = strings(x.later) ?? []
  if ('hist' in x) out.hist = Array.isArray(x.hist) ? x.hist.filter((h) => isObj(h) && typeof h.id === 'string' && ['done', 'skipped', 'later'].includes(h.act as string)) : []
  if ('start' in x) {
    const st = x.start
    if (isObj(st) && typeof st.choice === 'string' && st.choice in START_LABEL) out.start = { choice: st.choice, light: st.light === true, missing: (strings(st.missing) ?? []).filter(isGearId), ...(isSpot(st.spot) ? { spot: st.spot } : {}) }
    else delete out.start
  }
  // parts of an exercise added later: drop only the part that makes no sense
  if (Array.isArray(x.exercises)) out.exercises = (x.exercises as Obj[]).map((e) => {
    const y = { ...e }
    const t = e.test, target = (v: unknown) => isObj(v) && fin(v.kg) && fin(v.reps)
    if ('test' in e && !(isObj(t) && fin(t.at) && fin(t.reps) && fin(t.rir) && target(t.was) && Array.isArray(e.plan) && !!e.plan[t.at])) delete y.test
    if ('base' in e && !target(e.base)) delete y.base
    if ('push' in e && !(isObj(e.push) && target(e.push.from))) delete y.push
    if ('more' in e && !(Number.isInteger(e.more) && (e.more as number) > 0 && (e.more as number) < 20)) delete y.more
    if ('sugg' in e && !(isObj(e.sugg) && fin(e.sugg.n) && fin(e.sugg.from))) delete y.sugg
    if ('max' in e && !(isObj(e.max) && fin(e.max.now))) delete y.max
    return y
  })
  if ('off' in x) out.off = Array.isArray(x.off) ? x.off.filter((e) => isObj(e) && typeof e.exId === 'string' && hasExercise(e.exId) && isObj(e.target) && fin(e.target.kg) && fin(e.target.reps) && Array.isArray(e.range) && Array.isArray(e.sets) && Array.isArray(e.plan) && e.plan.length > 0) : []
  if ('pick' in x && !['first', 'second', 'third', 'own'].includes(x.pick as string)) delete out.pick
  if ('saved' in x && !(isObj(x.saved) && typeof x.saved.id === 'string' && fin(x.saved.at))) delete out.saved
  if ('sore' in x) { const sore = cleanSore(x.sore); if (sore) out.sore = sore; else delete out.sore }
  const c = x.clock
  if ('clock' in x && !(isObj(c) && ['rest', 'move', 'work', 'ready'].includes(c.kind as string) && fin(c.endsAt) && fin(c.total) && (c.pausedLeft === undefined || fin(c.pausedLeft)))) delete out.clock
  for (const k of ['pausedAt', 'pausedMs', 'restEndsAt', 'finishedAt']) if (k in x && !fin(x[k])) delete out[k]
  if ('crew' in x) { const c2 = cleanCrew(x.crew, n); if (c2) out.crew = c2; else delete out.crew }
  for (const k of ['started', 'gymOn', 'run', 'away', 'trimmed']) if (k in x && typeof x[k] !== 'boolean') delete out[k]
  if ('ended' in x) { const r = isObj(x.ended) ? strings(x.ended.rows) : undefined; if (r && isObj(x.ended) && fin(x.ended.at)) out.ended = { rows: r, at: x.ended.at }; else delete out.ended }
  if ('ratingSkipped' in x) out.ratingSkipped = Array.isArray(x.ratingSkipped) ? x.ratingSkipped.filter(fin) : []
  return out
}

const plain = (v: unknown, keep: (val: unknown) => boolean = () => true): Obj =>
  isObj(v) ? Object.fromEntries(Object.entries(v).filter(([, x]) => keep(x))) : {}

/** Returns a copy of saved state that is safe to load. */
export function sanitizeState(raw: unknown): Obj {
  if (!isObj(raw)) return {}
  const s: Obj = { ...raw }
  s.profile = sanitizeProfile(raw.profile)
  s.logs = Array.isArray(raw.logs) ? raw.logs.filter((l) => isObj(l) && ymd(l.date) && typeof l.id === 'string').map((l) => cleanLog(l as Obj)) : []
  s.weeks = Object.fromEntries(Object.entries(plain(raw.weeks, (w) => isObj(w) && typeof w.kcalAdjust === 'number')).map(([k, w]) => [k, cleanWeek(w as Obj)]))
  s.sessions = Object.fromEntries(Object.entries(plain(raw.sessions, (x) => isObj(x) && ymd(x.date) && Array.isArray(x.exercises) && x.exercises.every((e) => isObj(e) && typeof e.exId === 'string' && Array.isArray(e.sets) && Array.isArray(e.plan)))).map(([k, v]) => [k, cleanSession(v as Obj)]))
  s.progress = plain(raw.progress, isObj)
  s.notes = cleanNotes(raw.notes)
  if ('results' in raw) s.results = cleanResults(raw.results)
  if ('fullPlan' in raw) { const f = cleanFull(raw.fullPlan); if (f) s.fullPlan = f; else delete s.fullPlan }
  s.swaps = plain(raw.swaps, (x) => typeof x === 'string')
  s.moves = plain(raw.moves, (x) => typeof x === 'string')
  s.connections = plain(raw.connections, isObj)
  const o = raw.timeOverride
  if ('timeOverride' in raw && !(isObj(o) && ymd(o.from) && ymd(o.until) && isObj(o.times) && fin(o.times.warmup) && fin(o.times.workout) && fin(o.times.cooldown))) delete s.timeOverride
  const pr = raw.prefs
  if ('prefs' in raw) {
    if (!isObj(pr)) delete s.prefs
    else {
      const cols = strings(pr.cols)?.filter((c) => ['weight', 'rest', 'move', 'work', 'speed', 'tempo', 'effort', 'notes'].includes(c))
      s.prefs = { voice: pr.voice !== false, beep: pr.beep !== false, startTime: typeof pr.startTime === 'string' && /^\d{1,2}:\d{2}$/.test(pr.startTime) ? pr.startTime : '18:00', cols: cols ?? ['weight', 'rest'], ...(typeof pr.startChoice === 'string' && pr.startChoice in START_LABEL ? { startChoice: pr.startChoice } : {}), ...(typeof pr.keepLight === 'boolean' ? { keepLight: pr.keepLight } : {}), ...(isSpot(pr.spot) ? { spot: pr.spot } : {}), ...(pr.rotate === false ? { rotate: false } : {}), ...(pr.dayCheck === false ? { dayCheck: false } : {}), ...(pr.streaks === false ? { streaks: false } : {}), ...(pr.streak === false ? { streak: false } : {}), ...(typeof pr.glance === 'boolean' ? { glance: pr.glance } : {}), ...(typeof pr.lockCard === 'boolean' ? { lockCard: pr.lockCard } : {}), ...(cleanAbsPrefs(pr.abs) ? { abs: cleanAbsPrefs(pr.abs) } : {}), ...(typeof pr.handsFree === 'boolean' ? { handsFree: pr.handsFree } : {}), ...(strings(pr.crew) ? { crew: strings(pr.crew)!.slice(0, 3) } : {}) }
    }
  }
  // the person's own exercises, and the plan built from them
  const own = plain(raw.ownExercises, (e) => isObj(e) && typeof e.id === 'string' && e.id.startsWith('own:') && typeof e.name === 'string')
  s.ownExercises = Object.fromEntries(Object.entries(own).map(([k, e]) => {
    const x = e as Obj
    const eq = ['barbell', 'dumbbells', 'machines', 'cables', 'bands', 'kettlebells', 'pullup', 'bodyweight'].includes(x.equipment as string) ? x.equipment : 'bodyweight'
    return [k, { id: k, name: String(x.name).slice(0, 60), pattern: 'core', equipment: eq, region: 'upper', primary: [], secondary: [], big: false, simple: true, avoid: [], startPct: 0, steps: [], tips: [], spot: 'none', custom: true }]
  }))
  s.gearAsked = Object.fromEntries(Object.entries(isObj(raw.gearAsked) ? raw.gearAsked : {}).filter(([k, v]) => v === true && /^(kettlebells|dumbbells):\d{1,4}(\.\d+)?$/.test(k)).slice(0, 100))
  const recs = (v: unknown, clean: (x: Obj) => Obj | undefined): Obj => Object.fromEntries(Object.entries(plain(v, isObj)).map(([k, x]) => [k, clean(x as Obj)]).filter(([, x]) => x))
  s.maxes = recs(raw.maxes, (x) => {
    const kg = num(x.kg, 0.1, 1500), reps = num(x.reps, 1, 1000)
    return ymd(x.at) && (kg !== undefined || reps !== undefined) ? { at: x.at, ...(kg !== undefined ? { kg } : {}), ...(reps !== undefined ? { reps } : {}), ...(ymd(x.tested) ? { tested: x.tested } : {}), ...(x.real === true ? { real: true } : {}) } : undefined
  })
  s.pushes = recs(raw.pushes, (x) => ({ ...(ymd(x.last) ? { last: x.last } : {}), ...(ymd(x.quiet) ? { quiet: x.quiet } : {}) }))
  s.partners = Object.fromEntries(Object.entries(plain(raw.partners, isObj)).slice(0, 50).map(([k, m]) => [k.slice(0, 20), kgMap(m)]))
  s.setsPref = plain(raw.setsPref, (v) => Number.isInteger(v) && (v as number) >= 1 && (v as number) <= 20)
  if ('strength' in raw) { if (isObj(raw.strength)) s.strength = ymd(raw.strength.since) ? { since: raw.strength.since } : {}; else delete s.strength }
  if ('weights' in raw) s.weights = cleanDaily(raw.weights, 20, 400)
  if ('weights' in raw) s.weighOn = Object.fromEntries(Object.entries(plain(raw.weighOn, ymd)).filter(([d]) => ymd(d)))
  if ('waists' in raw) s.waists = cleanDaily(raw.waists, 30, 250)
  if ('scale' in raw) s.scale = cleanScale(raw.scale)
  if ('scaleFlip' in raw) s.scaleFlip = plain(raw.scaleFlip, (v) => typeof v === 'boolean')
  if ('look' in raw) s.look = cleanLook(raw.look)
  if ('form' in raw) s.form = cleanForm(raw.form)
  if ('typedMax' in raw) s.typedMax = cleanTyped(raw.typedMax)
  if ('checks' in raw) s.checks = cleanChecks(raw.checks)
  if ('tracker' in raw) { const t = cleanTracker(raw.tracker); if (t) s.tracker = t; else delete s.tracker }
  if ('numbers' in raw) s.numbers = cleanAllNumbers(raw.numbers)
  if ('measures' in raw) s.measures = cleanMeasures(raw.measures)
  if ('goals' in raw) s.goals = cleanGoals(raw.goals)
  if ('vest' in raw) { const v = cleanVest(raw.vest); if (v) s.vest = v; else delete s.vest }
  if ('abs' in raw) { const a = cleanAbs(raw.abs); if (a) s.abs = a; else delete s.abs }
  if ('recovery' in raw) { const r = cleanRecoveryRun(raw.recovery); if (r) s.recovery = r; else delete s.recovery }
  if ('feelsOff' in raw) { const f = cleanFeels(raw.feelsOff); if (f) s.feelsOff = f; else delete s.feelsOff }
  if ('myAbs' in raw) s.myAbs = cleanMyAbs(raw.myAbs)
  if ('absDraft' in raw) { const d = cleanAbsDraft(raw.absDraft); if (d) s.absDraft = d; else delete s.absDraft }
  if ('health' in raw) { const h = cleanHealth(raw.health); if (h) s.health = h; else delete s.health }
  if ('path' in raw) s.path = cleanPath(raw.path)
  if ('tuning' in raw) s.tuning = cleanTuning(raw.tuning)
  if ('grown' in raw && raw.grown !== 14 && raw.grown !== 18) delete s.grown
  if ('badgesSeen' in raw) s.badgesSeen = cleanSeen(raw.badgesSeen)
  if ('help' in raw) s.help = cleanHelp(raw.help)
  if ('planner' in raw) s.planner = cleanPlanner(raw.planner)
  if ('backupAt' in raw && !ymd(raw.backupAt)) delete s.backupAt
  if ('food' in raw) s.food = cleanFood(raw.food)
  if ('myWorkouts' in raw) s.myWorkouts = cleanSaved(raw.myWorkouts, (id) => hasExercise(id))
  const cp = sanitizeCustomPlan(raw.customPlan, (id) => hasExercise(id))
  if (cp) s.customPlan = cp
  else delete s.customPlan
  if (s.programStart !== undefined && !ymd(s.programStart)) delete s.programStart
  if (s.units !== 'metric' && s.units !== 'imperial') delete s.units
  for (const k of ['done', 'unitsSet']) if (k in s && typeof s[k] !== 'boolean') delete s[k]
  if (typeof s.step !== 'number' || !Number.isFinite(s.step) || s.step < 0) s.step = 0
  return s
}
