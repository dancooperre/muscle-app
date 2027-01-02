import type { ScaleId } from './data/scale'
import type { ScaleLog } from './lib/scale'
import { forgetKroger } from './lib/kroger'
import { addAnswer, careful, cleanNumbers, forgetTracker, nightsInto, withoutTracker, type Answer, type Numbers, type Tracker } from './lib/tracker'
import type { Book } from './lib/history'
import type { FormNote } from './lib/form'
import { create } from 'zustand'
import { createJSONStorage, persist } from 'zustand/middleware'
import { phoneStorage, slimOld } from './lib/slim'
import type { Profile, Units } from './lib/types'
import type { ConnectionResult, Target } from './lib/connect'
import { SETTLE_DAYS } from './lib/levelup'
import { weekKey, type ActivityLog, type WeekOverride } from './lib/week'
import type { SessionLog } from './lib/session'
import type { Target as LiftTarget } from './lib/progress'
import { atAge, crossed, type StepUp } from './lib/age'
import { keyOf } from './lib/another'
import { ripple } from './lib/ripple'
import { withGoal } from './lib/goals'
import { migrateState } from './lib/migrate'
import { sanitizeState } from './lib/sanitize'
import type { TimeOverride } from './lib/timeset'
import { usualFor } from './lib/traintimes'
import { DEFAULT_PREFS, type Prefs } from './lib/prefs'
import { registerExact, registerOwnIngredients } from './data/shakes'
import { registerCustomExercises, type Exercise } from './data/exercises'
import { equipmentFrom } from './lib/equipment'
import type { MaxEst, StrengthState } from './lib/strength'
import type { PushMemory } from './lib/coach'
import { addDays, parseYmd, weekdayIndex, ymd } from './lib/week'
import { EMPTY_FOOD, type FoodState } from './lib/food'
import type { Note } from './lib/feedback'
import type { Path } from './lib/path'
import { absLog, type AbsRun } from './lib/abs'
import { RECOVERY_NAME, type FeelsOff } from './lib/recovery'
import type { AbsDraft, MyAbs } from './lib/myabs'
import type { VestState } from './lib/vest'
import type { MyGoal } from './lib/mygoals'
import type { HealthCheck } from './lib/health'
import type { Results } from './lib/results'
import type { FullPlan } from './lib/fullplan'
import { NO_TUNING, resetForGoal, type Tuning } from './lib/tuning'
import type { DayCheck, Measures, PartId } from './lib/daycheck'
import type { Daily } from './lib/trend'
import type { CustomPlan, DDay } from './lib/plandraft'
import { putOnDay, takeOff } from './lib/ownday'
import type { SavedWorkout } from './lib/myworkouts'
import { LATEST } from './data/updates'
import type { Look } from './lib/look'
import { dropTarget, dropTyped, learnTyped, okDay, type TypedMax } from './lib/typedmax'
import { NO_HELP, type HelpState } from './data/help'
import { EMPTY_PLANNER, moveSlots, withMoves, type Move, type PlannerState } from './lib/planner'

export interface State {
  profile: Partial<Profile>
  step: number
  done: boolean
  units: Units
  unitsSet: boolean
  connections: Partial<Record<Target, ConnectionResult>>
  logs: ActivityLog[]
  weeks: Record<string, WeekOverride>
  /** workouts, saved after every set, keyed by date */
  sessions: Record<string, SessionLog>
  /** next target weight and reps per exercise */
  progress: Record<string, LiftTarget>
  /** exercise swaps to remember: replaced id -> new id */
  swaps: Record<string, string>
  /** workouts moved to another day: from date -> to date */
  moves: Record<string, string>
  programStart?: string
  /** a temporary change of warm-up, workout and cool-down times */
  timeOverride?: TimeOverride
  prefs: Prefs
  /** a plan the person built or imported. Without it the app makes the plan. */
  customPlan?: CustomPlan
  /** workouts they put together, named and kept to use again */
  myWorkouts: SavedWorkout[]
  setMyWorkouts: (f: (l: SavedWorkout[]) => SavedWorkout[]) => void
  /** a workout they typed in, on a date or every week on that weekday. `was` is the saved one the list came from. */
  putOwn: (x: { date: string; day: DDay; every: boolean; was?: string }) => void
  /** take it off that date, or off every week */
  dropOwn: (date: string, every: boolean) => void
  addOwnExercises: (own: Exercise[]) => void
  /** the person's own exercises from imported plans. Kept even if the plan is removed, so old workouts still show. */
  ownExercises: Record<string, Exercise>
  /** equipment questions already answered ("kettlebells:15.9"), so each is asked once */
  gearAsked: Record<string, boolean>
  /** estimated max per exercise (best clean reps for bodyweight moves) */
  maxes: Record<string, MaxEst>
  /** when each exercise last went up, and how long "Stay" keeps it quiet */
  pushes: Record<string, PushMemory>
  /** the number of sets to start from, once it differs from the plan */
  setsPref: Record<string, number>
  /** "Find your strength". Missing = never asked. */
  strength?: StrengthState
  /** partners' weights by first name, only on this phone */
  partners: Record<string, Record<string, number>>
  savePartners: (p: Record<string, Record<string, number>>) => void
  /** meals, shakes and the shopping list */
  food: FoodState
  setFood: (f: (x: FoodState) => FoodState) => void
  /** body weight in kg and waist in cm, one a day */
  weights: Daily
  /** the day each weigh-in was typed in, for the streak */
  weighOn: Record<string, string>
  waists: Daily
  /** what their scale shows besides weight, typed in (lib/scale.ts) */
  scale: ScaleLog
  /** the numbers their scale shows in the other unit, such as muscle in percent */
  scaleFlip: Partial<Record<ScaleId, boolean>>
  setScale: (date: string, v: Partial<Record<ScaleId, number | undefined>>, flip: Partial<Record<ScaleId, boolean>>) => void
  /** colours, letters, size and the order of the Plan tab */
  look: Look
  /** best sets they typed in themselves */
  /** the last form check of each exercise, in words only */
  form: Record<string, FormNote>
  setForm: (exId: string, n: FormNote) => void
  typedMax: TypedMax[]
  setWeight: (date: string, kg: number | undefined) => void
  setWaist: (date: string, cm: number | undefined) => void
  /** sport tests, such as a 40-yard dash */
  results: Results
  setResults: (f: (r: Results) => Results) => void
  /** since when they follow the full plan, and what they weighed then */
  fullPlan?: FullPlan
  setFullPlan: (p: FullPlan | undefined) => void
  /** how they felt, by day */
  checks: Record<string, DayCheck>
  setCheck: (date: string, c: DayCheck) => void
  /** what their watch or band measured. The key is not in here (lib/tracker.ts) */
  tracker?: Tracker
  setTracker: (t: Tracker | undefined) => void
  addTracked: (a: Answer) => void
  /** disconnected: with everything it brought, or only the connection */
  dropTracker: (all: boolean) => void
  /** heart rate, HRV and steps they typed themselves, by day */
  numbers: Record<string, Numbers>
  setNumbers: (date: string, n: Numbers) => void
  measures: Measures
  setMeasure: (id: PartId, date: string, cm: number) => void
  /** notes to help build the app. They leave the phone only when the person shares them. */
  notes: Note[]
  setNotes: (f: (l: Note[]) => Note[]) => void
  /** what the weekly checks changed */
  tuning: Tuning
  /** the projected path of their weight, looked at every Sunday (lib/path.ts) */
  path?: Path
  setTuning: (t: Tuning, profile?: Partial<Profile>) => void
  /** reminder times, workout times and answers to "you missed a workout" */
  planner: PlannerState
  setPlanner: (p: Partial<PlannerState> | ((p: PlannerState) => Partial<PlannerState>)) => void
  /** put a missed workout on a new day, with the ones after it */
  moveWorkouts: (m: Move[]) => void
  /** the walkthrough and tips they have seen */
  help: HelpState
  /** badges they were congratulated on */
  badgesSeen?: string[]
  setBadgesSeen: (ids: string[]) => void
  setPath: (path: Path) => void
  /** the health check before the first workout. Never which answer they ticked. */
  health?: HealthCheck
  /** the quick ab workout that is going */
  abs?: AbsRun
  /** the recovery that is going, on the same clock */
  recovery?: AbsRun
  /** what feels off, for that day only */
  feelsOff?: FeelsOff
  /** ab workouts they made and named */
  myAbs: MyAbs[]
  /** the one they are changing now, not saved yet */
  absDraft?: AbsDraft
  /** goals they set for themselves, also the reached ones, for the look back each January */
  goals: MyGoal[]
  setGoals: (f: (l: MyGoal[]) => MyGoal[]) => void
  /** running with a weighted vest, only when they turned it on */
  vest?: VestState
  setVest: (v: VestState | undefined) => void
  setHealth: (h: HealthCheck) => void
  /** they just turned 14 or 18: said once on the Plan tab */
  grown?: StepUp
  setBirth: (birth: string) => void
  /** the birthday may have been since the app was last open */
  /** old workouts drop what only mattered on the day (lib/slim.ts) */
  slim: () => void
  refreshAge: () => void
  clearGrown: () => void
  setHelp: (h: Partial<HelpState>) => void
  /** the day of the last backup file */
  backupAt?: string
  setBackupAt: (date: string) => void
  addTyped: (t: Omit<TypedMax, 'id' | 'was'>) => void
  removeTyped: (id: string) => void
  setLook: (l: Look | null) => void
  setMax: (exId: string, m: MaxEst) => void
  setPush: (exId: string, m: PushMemory) => void
  setSetsPref: (exId: string, n: number | undefined) => void
  setStrength: (s: StrengthState) => void
  markGearAsked: (key: string) => void
  setCustomPlan: (p: CustomPlan | undefined, own?: Exercise[]) => void
  setTimeOverride: (o: TimeOverride | undefined) => void
  setPrefs: (p: Partial<Prefs>) => void
  setAbs: (r: AbsRun | undefined) => void
  setRecovery: (r: AbsRun | undefined) => void
  setFeelsOff: (f: FeelsOff) => void
  /** the same as endAbs */
  endRecovery: (now: number) => number | undefined
  setMyAbs: (f: (l: MyAbs[]) => MyAbs[]) => void
  setAbsDraft: (d: AbsDraft | undefined) => void
  /** ends it, and logs it when they did at least a minute. Gives back the minutes. */
  endAbs: (now: number) => number | undefined
  setAnswer: <K extends keyof Profile>(k: K, v: Profile[K]) => void
  /** save the detailed equipment list, and the short list the rest of the app reads */
  setGear: (g: Partial<Pick<Profile, 'gear' | 'trainAt' | 'vestKg' | 'ankleKg'>>) => void
  updateLog: (id: string, p: Partial<Omit<ActivityLog, 'id'>>) => void
  setStep: (n: number) => void
  finish: () => void
  setUnits: (u: Units) => void
  setConnection: (t: Target, r: ConnectionResult | undefined) => void
  addLog: (l: Omit<ActivityLog, 'id'>) => string
  removeLog: (id: string) => void
  saveWeek: (key: string, w: WeekOverride) => void
  ensureStart: (key: string) => void
  putSession: (s: SessionLog) => void
  /** by session key: the date, or "2026-12-22#2" for an extra workout */
  updateSession: (key: string, f: (s: SessionLog) => SessionLog) => void
  /** throw away a draft (edited but not started) so the plan is rebuilt */
  dropDraft: (date: string) => void
  setProgress: (exId: string, t: LiftTarget) => void
  editBook: (f: (b: Book) => Partial<Book>) => void
  setSwap: (from: string, to: string) => void
  moveWorkout: (from: string, to: string) => void
  undoMove: (to: string) => void
  reset: () => void
}

const initial = {
  profile: {} as Partial<Profile>,
  step: 0,
  done: false,
  units: 'metric' as Units,
  unitsSet: false,
  connections: {} as Partial<Record<Target, ConnectionResult>>,
  logs: [] as ActivityLog[],
  weeks: {} as Record<string, WeekOverride>,
  sessions: {} as Record<string, SessionLog>,
  progress: {} as Record<string, LiftTarget>,
  swaps: {} as Record<string, string>,
  moves: {} as Record<string, string>,
  programStart: undefined as string | undefined,
  timeOverride: undefined as TimeOverride | undefined,
  prefs: DEFAULT_PREFS,
  customPlan: undefined as CustomPlan | undefined,
  myWorkouts: [] as SavedWorkout[],
  ownExercises: {} as Record<string, Exercise>,
  gearAsked: {} as Record<string, boolean>,
  maxes: {} as Record<string, MaxEst>,
  pushes: {} as Record<string, PushMemory>,
  setsPref: {} as Record<string, number>,
  partners: {} as Record<string, Record<string, number>>,
  strength: undefined as StrengthState | undefined,
  food: EMPTY_FOOD,
  weights: {} as Daily,
  weighOn: {} as Record<string, string>,
  waists: {} as Daily,
  scale: {} as ScaleLog,
  scaleFlip: {} as Partial<Record<ScaleId, boolean>>,
  results: {} as Results,
  fullPlan: undefined as FullPlan | undefined,
  look: {} as Look,
  form: {} as Record<string, FormNote>,
  typedMax: [] as TypedMax[],
  checks: {} as Record<string, DayCheck>,
  tracker: undefined as Tracker | undefined,
  numbers: {} as Record<string, Numbers>,
  measures: {} as Measures,
  tuning: NO_TUNING,
  path: undefined as Path | undefined,
  planner: EMPTY_PLANNER,
  help: NO_HELP,
  notes: [] as Note[],
  badgesSeen: undefined as string[] | undefined,
  grown: undefined as StepUp | undefined,
  health: undefined as HealthCheck | undefined,
  abs: undefined as AbsRun | undefined,
  recovery: undefined as AbsRun | undefined,
  feelsOff: undefined as FeelsOff | undefined,
  myAbs: [] as MyAbs[],
  absDraft: undefined as AbsDraft | undefined,
  goals: [] as MyGoal[],
  vest: undefined as VestState | undefined,
  backupAt: undefined as string | undefined,
}
const put = (d: Daily, date: string, v: number | undefined): Daily => { const out = { ...d }; if (v === undefined) delete out[date]; else out[date] = v; return out }

/** Every change of the answers goes through here, so nothing saved earlier keeps showing the old answer (lib/ripple.ts). */
function changed(s: State, p: Partial<Profile>): Partial<State> {
  const today = ymd(new Date()), profile = withGoal({ ...s.profile, ...p })
  // their usual time moves only when it does not fit the parts of the day they just picked
  const startTime = p.trainTimes ? usualFor(p.trainTimes, s.prefs.startTime) : s.prefs.startTime
  const prefs = startTime === s.prefs.startTime ? {} : { prefs: { ...s.prefs, startTime } }
  if (!s.done || !isComplete(s.profile)) return { profile, ...prefs }
  let tuning = profile.goal !== s.profile.goal ? resetForGoal(s.profile, s.tuning, today) : s.tuning
  // a new level starts its own count, and nobody is asked again right away
  if (profile.level !== s.profile.level) tuning = { ...tuning, levelAt: today, quiet: { ...tuning.quiet, level: ymd(addDays(parseYmd(today), SETTLE_DAYS)) } }
  return { profile, tuning, ...prefs, ...ripple({ ...s, tuning }, s.profile, profile, today) }
}

/** Saves a weigh-in, and the day it was typed in. Fixing an older one does not make it a new one. */
function weighed(s: State, date: string, kg: number | undefined): Pick<State, 'weights' | 'weighOn'> {
  const today = ymd(new Date()), on = s.weighOn[date] ?? (s.weights[date] === undefined || date === today ? today : undefined), weighOn = { ...s.weighOn }
  if (kg === undefined || !on) delete weighOn[date]; else weighOn[date] = on
  return { weights: put(s.weights, date, kg), weighOn }
}

// zustand persist writes to localStorage synchronously on every state change.
export const useStore = create<State>()(
  persist(
    (set) => ({
      ...initial,
      setAnswer: (k, v) => set((s) => {
        const next = changed(s, { [k]: v })
        // a new weight typed in the answers is a weigh-in too
        return k === 'weightKg' && s.done && typeof v === 'number' && v >= 20 && v <= 400 ? { ...next, ...weighed(s, ymd(new Date()), v) } : next
      }),
      setBirth: (birth) => set((s) => changed(s, atAge({ ...s.profile, birth }, ymd(new Date())))),
      refreshAge: () => set((s) => {
        const p = atAge(s.profile, ymd(new Date())), up = p.age === undefined ? undefined : crossed(s.profile.age, p.age)
        return p.age === s.profile.age ? s : { ...changed(s, p), ...(up ? { grown: up } : {}) }
      }),
      slim: () => set((s) => { const sessions = slimOld(s.sessions, ymd(new Date())); return sessions === s.sessions ? s : { sessions } }),
      setNotes: (f) => set((s) => ({ notes: f(s.notes) })),
      setPath: (path) => set({ path }),
      setHealth: (health) => set({ health }),
      setAbs: (abs) => set({ abs }),
      setRecovery: (recovery) => set({ recovery }),
      setFeelsOff: (feelsOff) => set({ feelsOff }),
      endRecovery: (now) => {
        let mins: number | undefined
        set((s) => { const log = s.recovery && absLog(s.recovery, now, RECOVERY_NAME); mins = log?.mins; return { recovery: undefined, ...(log ? { logs: [...s.logs, { ...log, id: `${now.toString(36)}${Math.random().toString(36).slice(2, 6)}` }] } : {}) } })
        return mins
      },
      setMyAbs: (f) => set((s) => ({ myAbs: f(s.myAbs) })),
      setAbsDraft: (absDraft) => set({ absDraft }),
      setGoals: (f) => set((s) => ({ goals: f(s.goals) })),
      setVest: (vest) => set({ vest }),
      endAbs: (now) => {
        let mins: number | undefined
        set((s) => { const log = s.abs && absLog(s.abs, now); mins = log?.mins; return { abs: undefined, ...(log ? { logs: [...s.logs, { ...log, id: `${now.toString(36)}${Math.random().toString(36).slice(2, 6)}` }] } : {}) } })
        return mins
      },
      setBadgesSeen: (badgesSeen) => set({ badgesSeen }),
      clearGrown: () => set({ grown: undefined }),
      setWeight: (date, kg) => set((s) => (okDay(date) ? weighed(s, date, kg) : s)),
      setWaist: (date, cm) => set((s) => (okDay(date) ? { waists: put(s.waists, date, cm) } : s)),
      setScale: (date, v, flip) => set((s) => (okDay(date) ? { scale: { ...s.scale, ...Object.fromEntries(Object.entries(v).map(([id, n]) => [id, put(s.scale[id as ScaleId] ?? {}, date, n)])) }, scaleFlip: { ...s.scaleFlip, ...flip } } : s)),
      setResults: (f) => set((s) => ({ results: f(s.results) })),
      setFullPlan: (fullPlan) => set({ fullPlan }),
      setCheck: (date, c) => set((s) => {
        // the streak counts the day they typed it, not the night it is about
        const was = s.checks[date], today = ymd(new Date()), on = was?.on ?? (!was || date === today ? today : undefined)
        // changed by hand, so it is theirs now and the watch leaves it alone
        const mine = was?.by && c.by && (was.hours !== c.hours || was.bed !== c.bed || was.up !== c.up) ? { by: undefined, ok: undefined } : {}
        return { checks: { ...s.checks, [date]: { ...c, ...mine, ...(on ? { on } : {}) } } }
      }),
      setTracker: (tracker) => set({ tracker }),
      // never `on`: what a watch sends is not something they did in the app, so it does not count for the streak
      addTracked: (a) => set((s) => { if (!s.tracker) return s; const tracker = addAnswer(s.tracker, a, careful(s.profile)); return { tracker, checks: nightsInto(s.checks, tracker, ymd(new Date())) } }),
      dropTracker: (all) => set((s) => ({ tracker: undefined, checks: all ? withoutTracker(s.checks) : Object.fromEntries(Object.entries(s.checks).map(([d, { by: _b, ok: _o, ...c }]) => [d, c])) })),
      setNumbers: (date, n) => set((s) => { if (!okDay(date)) return s; const { [date]: _old, ...rest } = s.numbers, c = cleanNumbers(n); return { numbers: c ? { ...rest, [date]: c } : rest } }),
      setMeasure: (id, date, cm) => set((s) => ({ measures: { ...s.measures, [id]: put(s.measures[id] ?? {}, date, cm) } })),
      setTuning: (tuning, profile = {}) => set((s) => ({ ...changed(s, profile), tuning })),
      setHelp: (h) => set((s) => ({ help: { ...s.help, ...h } })),
      setPlanner: (f) => set((s) => ({ planner: { ...s.planner, ...(typeof f === 'function' ? f(s.planner) : f) } })),
      moveWorkouts: (m) => set((s) => {
        const days = new Set(m.flatMap((x) => [x.from, x.to])), keep = <T,>(o: Record<string, T>, ok: (v: T) => boolean) => Object.fromEntries(Object.entries(o).filter(([d, v]) => !days.has(d) || ok(v)))
        // a draft or a time picked for the old workout does not fit the new one
        return { moves: withMoves(s.moves, m), sessions: keep(s.sessions, (x) => x.started !== false), planner: { ...s.planner, slots: moveSlots(s.planner.slots, m) } }
      }),
      setBackupAt: (backupAt) => set({ backupAt }),
      setGear: (g) => set((s) => { const gear = g.gear ?? []; return changed(s, { ...g, gear, equipment: equipmentFrom(gear) }) }),
      updateLog: (id, p) => set((s) => ({ logs: s.logs.map((l) => (l.id === id ? { ...l, ...p } : l)) })),
      setStep: (step) => set({ step }),
      setTimeOverride: (timeOverride) => set({ timeOverride }),
      markGearAsked: (key) => set((s) => ({ gearAsked: { ...s.gearAsked, [key]: true } })),
      setCustomPlan: (customPlan, own = []) => set((s) => ({ customPlan, ownExercises: { ...s.ownExercises, ...Object.fromEntries(own.map((e) => [e.id, e])) } })),
      putOwn: (x) => set((s) => {
        const r = putOnDay(s.planner.own, s.myWorkouts, { ...x, now: Date.now(), today: ymd(new Date()) })
        return { myWorkouts: r.list, ...clearDay(s, x.date, x.every), planner: { ...s.planner, own: r.own } }
      }),
      dropOwn: (date, every) => set((s) => ({ ...clearDay(s, date, every), planner: { ...s.planner, own: takeOff(s.planner.own, date, every) } })),
      addOwnExercises: (own) => set((s) => ({ ownExercises: { ...s.ownExercises, ...Object.fromEntries(own.map((e) => [e.id, e])) } })),
      setMyWorkouts: (f) => set((s) => ({ myWorkouts: f(s.myWorkouts) })),
      setPrefs: (p) => set((s) => ({ prefs: { ...s.prefs, ...p } })),
      savePartners: (p) => set((s) => ({ partners: { ...s.partners, ...Object.fromEntries(Object.entries(p).map(([n, kg]) => [n, { ...s.partners[n], ...kg }])) } })),
      setFood: (f) => set((s) => ({ food: f(s.food) })),
      addTyped: (t) => set((s) => {
        if (!okDay(t.date)) return s
        const x = { ...t, id: `${Date.now().toString(36)}${Math.random().toString(36).slice(2, 6)}`, was: s.maxes[t.exId] }, max = learnTyped(s.maxes[t.exId], x)
        // an older day changes nothing they train with now
        const next = max?.at === t.date && max !== x.was ? t.next : undefined, saved = { ...x, next, from: next && s.progress[t.exId] }
        return { typedMax: [...s.typedMax, saved], ...(max ? { maxes: { ...s.maxes, [t.exId]: max } } : {}), ...(next ? { progress: { ...s.progress, [t.exId]: next } } : {}) }
      }),
      removeTyped: (id) => set((s) => { const t = dropTarget(s.typedMax, s.progress, id); return { ...dropTyped(t.typedMax, s.maxes, id), progress: t.progress } }),
      setForm: (exId, n) => set((s) => ({ form: { ...s.form, [exId]: n } })),
      setLook: (l) => set((s) => ({ look: l ? { ...s.look, ...l } : {} })),
      setMax: (exId, m) => set((s) => ({ maxes: { ...s.maxes, [exId]: m } })),
      setPush: (exId, m) => set((s) => ({ pushes: { ...s.pushes, [exId]: m } })),
      setSetsPref: (exId, n) => set((s) => { const setsPref = { ...s.setsPref }; if (n) setsPref[exId] = n; else delete setsPref[exId]; return { setsPref } }),
      setStrength: (strength) => set({ strength }),
      // someone new starts with a week of finding out what they can lift
      finish: () => set((s) => ({ done: true, step: 0, ...(!s.done && s.profile.weightKg && !Object.keys(s.weights).length ? { weights: { [ymd(new Date())]: s.profile.weightKg } } : {}), ...(!s.done && !s.strength && Object.keys(s.sessions).length === 0 ? { strength: { since: ymd(new Date()) } } : {}), programStart: s.programStart ?? weekKey(new Date()), ...(!s.done ? { help: { ...s.help, seen: LATEST } } : {}), ...(!s.done && !s.planner.since ? { planner: { ...s.planner, since: ymd(new Date()) } } : {}) })),
      setUnits: (units) => set({ units, unitsSet: true }),
      setConnection: (t, r) =>
        set((s) => {
          const connections = { ...s.connections }
          if (r) connections[t] = r
          else delete connections[t]
          return { connections }
        }),
      addLog: (l) => { const id = `${Date.now().toString(36)}${Math.random().toString(36).slice(2, 6)}`; set((s) => ({ logs: [...s.logs, { ...l, id }] })); return id },
      removeLog: (id) => set((s) => ({ logs: s.logs.filter((x) => x.id !== id) })),
      saveWeek: (key, w) => set((s) => ({ weeks: { ...s.weeks, [key]: w } })),
      ensureStart: (key) => set((s) => (s.programStart ? s : { programStart: key })),
      putSession: (sess) => set((s) => ({ sessions: { ...s.sessions, [keyOf(sess)]: sess } })),
      dropDraft: (date) => set((s) => (s.sessions[date]?.started === false ? { sessions: Object.fromEntries(Object.entries(s.sessions).filter(([k]) => k !== date)) } : s)),
      updateSession: (date, f) => set((s) => (s.sessions[date] ? { sessions: { ...s.sessions, [date]: f(s.sessions[date]) } } : s)),
      setProgress: (exId, t) => set((s) => ({ progress: { ...s.progress, [exId]: t } })),
      editBook: (f) => set((s) => f(s)),
      setSwap: (from, to) => set((s) => ({ swaps: { ...s.swaps, [from]: to } })),
      moveWorkout: (from, to) => set((s) => ({ moves: { ...s.moves, [from]: to }, planner: { ...s.planner, slots: moveSlots(s.planner.slots, [{ from, to }]) } })),
      undoMove: (to) => set((s) => ({ moves: Object.fromEntries(Object.entries(s.moves).filter(([, v]) => v !== to)) })),
      reset: () => {
        set({ ...initial })
        localStorage.removeItem('muscle-app')
        forgetKroger()
        forgetTracker()
      },
    }),
    {
      name: 'muscle-app',
      version: 7,
      storage: createJSONStorage(() => phoneStorage(window.localStorage)),
      // keeps every saved answer when the app is updated (see lib/migrate.ts)
      migrate: (old, version) => migrateState(old, version) as unknown as State,
      // damaged saved data must never crash the app: keep what is valid, drop the rest
      merge: (persisted, current) => ({ ...current, ...(sanitizeState(persisted) as Partial<State>) }),
    },
  ),
)

/** What was prepared or moved on a day gives way to what they just put there. Started workouts never change. */
function clearDay(s: Pick<State, 'sessions' | 'moves'>, date: string, every: boolean): Pick<State, 'sessions' | 'moves'> {
  const hit = (d: string) => d === date || (every && d > date && weekdayIndex(parseYmd(d)) === weekdayIndex(parseYmd(date)))
  return { sessions: Object.fromEntries(Object.entries(s.sessions).filter(([k, x]) => x.started !== false || !hit(k))), moves: Object.fromEntries(Object.entries(s.moves).filter(([a, b]) => !hit(a) && !hit(b))) }
}

// the person's own exercises and shake ingredients must be known before anything draws a workout
let mine: unknown, exact: unknown
const sync = (s: Pick<State, 'ownExercises' | 'food'>) => {
  registerCustomExercises(s.ownExercises ?? {})
  if (s.food.mine !== mine) registerOwnIngredients((mine = s.food.mine) as State['food']['mine'])
  if (s.food.exact !== exact) registerExact((exact = s.food.exact) as State['food']['exact'])
}
sync(useStore.getState())
useStore.subscribe(sync)

export function isComplete(p: Partial<Profile>): p is Profile {
  return ['sex', 'age', 'heightCm', 'weightKg', 'goal', 'level', 'daysPerWeek'].every(
    (k) => p[k as keyof Profile] !== undefined,
  )
}
