import { useEffect, useMemo, useState } from 'react'
import { Navigate, useLocation, useSearchParams } from 'react-router-dom'
import { isComplete, useStore } from '../store'
import { Badge, Button, Card, IconButton, LinkButton, ProgressBar, Screen, Segmented, Stat, Why } from '../components/ui'
import DayTable from '../components/DayTable'
import OwnDayButton from '../components/OwnDayButton'
import GymMode from '../components/GymMode'
import { TimeBanner } from '../components/TimeBanner'
import { ExerciseFinder, WorkoutChecklist, WorkoutPicks } from '../components/WorkoutPicker'
import { focusOfGroups, recommend, type Recommendation } from '../lib/picker'
import { fitRotations, hasRotations, lastLogged, logInList, makeRotations, restNow, rotatedSeconds, runningOrder, splitRotations, tickOff, tickOn, trade } from '../lib/rotation'
import { addToRow, isComplex, setComplex } from '../lib/grid'
import { groupsOfDay } from '../lib/week'
import StartScreen from '../components/StartScreen'
import { SavedPicks, SaveWorkout } from '../components/SaveWorkout'
import { fromSaved, readyOnes, sameWorkout, toSaved, withEnds, type SavedWorkout } from '../lib/myworkouts'
import FixWorkout from '../components/FixWorkout'
import SoreCard from '../components/SoreCard'
import ActivityLogCard from '../components/ActivityLogCard'
import { MaxButton } from '../components/QuickAdd'
import SpentButton from '../components/SpentButton'
import { answerFelt, answerLeft, answerTry, applyMax, testWeekOn, type TryAnswer } from '../lib/strength'
import { inTwoWeeks, pastWith, rememberSets, suggestSets, withSuggestion } from '../lib/coach'
import { unratedTargets, withLiftLogs } from '../lib/fix'
import { trainedDays } from '../lib/history'
import { cardioGear, normalizeGear } from '../lib/equipment'
import type { Equipment } from '../lib/types'
import { AbsCard, RecoveryCard } from '../components/AbsButton'
import HealthCheck, { HealthWait } from '../components/HealthCheck'
import { mayStart } from '../lib/health'
import { atGym } from '../lib/atgym'
import InstallCard from '../components/InstallCard'
import { unlockAudio } from '../lib/audio'
import { ASSUMED_SET_SECONDS, fmtMinutes, plannedSeconds, fitToMinutes, layoutOf, tableMode, type Layout, type LayoutCtx } from '../lib/blocks'
import { activeTimes, splitTotal, totalOf } from '../lib/timeset'
import { gearKey } from '../lib/plandraft'
import { customDayFor, mergeDays, toSession, uid } from '../lib/plandraft'
import { dayTitle } from '../lib/plan'
import { paceLine, paceOf, regularOf } from '../lib/heart'
import { seenDays } from '../lib/tracker'
import { cardioSession } from '../lib/cardio'
import AnotherWorkout from '../components/AnotherWorkout'
import { BoostToday } from '../components/GoalHelp'
import { useGoals } from '../components/Goals'
import { bestReps, boostOn, helpFor, helpWorkout, lightOn } from '../lib/goalhelp'
import { goalName } from '../lib/mygoals'
import { ORDINAL, another, dayCap, extrasOn, sessionKey } from '../lib/another'
import { EndSheet, MoreSheet } from '../components/MidWorkout'
import AddSheet from '../components/AddSheet'
import { addMoves, endEarly, extend, keepGoing, type MoreCtx } from '../lib/midway'
import { pauseSession, resumeSession } from '../lib/gym'
import { toast } from '../lib/toast'
import MissingSheet from '../components/MissingSheet'
import { alsoMissing, needsGear, replaceInPlan, type Change } from '../lib/missing'
import { gearOf } from '../lib/equipment'
import type { GearId } from '../data/gear'
import WeekStrip from '../components/WeekStrip'
import Icon from '../components/Icon'
import ExerciseCard from '../components/ExerciseCard'
import HolidayCard from '../components/HolidayCard'
import RestAsk from '../components/RestAsk'
import SeasonCard from '../components/SeasonCard'
import RestTimer from '../components/RestTimer'
import { weekArgs } from '../lib/weekargs'
import { addDays, parseYmd, planWeek, weekKey, ymd } from '../lib/week'
import { sportFocus, sportText, sportWork } from '../lib/sportplan'
import { volumeFor } from '../lib/season'
import { bestVolume } from '../lib/rotation'
import { canSwap, generateSession, isDeloadWeek, joinSessions, nextSwap, plan, programWeek, shrinkSets, type GenProfile, type PlannedExercise } from '../lib/program'
import { isBadDay, trimDay } from '../lib/daycheck'
import DayCheckCard from '../components/DayCheckCard'
import { createPortal } from 'react-dom'
import { Sheet } from '../components/food'
import { Fold } from '../components/Simple'
import WorkoutTime from '../components/WorkoutTime'
import { STEP } from '../lib/simple'
import PlateCalc from '../components/PlateCalc'
import { pastLifts } from '../lib/best'
import { toLog, finishSession, isStarted, nextSet, rateExercise, restSeconds, sessionProgress, sessionStats, startSession, undoSet, type ExerciseLog, type PickId, type SessionLog } from '../lib/session'
import type { Rating } from '../lib/progress'
import { loadableFor, type Loadout } from '../lib/loading'
import type { Focus } from '../lib/plan'
import { getExercise } from '../data/exercises'
import { greet } from '../lib/name'
import { GENTLE_WEEKS, isHeavyBeginner } from '../lib/nutrition'
import { leaveCrew, partnerWeights, savedKg } from '../lib/crew'
import { fmtWeight } from '../lib/units'

export default function Workout() {
  const s = useStore(), { list: goals, source: goalSource } = useGoals()
  const { profile, units, sessions, progress, swaps, moves, logs, putSession, updateSession, dropDraft, setProgress, setSwap, moveWorkout, undoMove, ensureStart, prefs, setPrefs, timeOverride, customPlan, gearAsked, markGearAsked, setAnswer, setGear, maxes, setMax, pushes, setPush, setsPref, setSetsPref, strength, setStrength, partners, savePartners, checks, myWorkouts, setMyWorkouts } = s
  const today = useMemo(() => new Date(), [])
  const todayStr = ymd(today)
  const key = weekKey(today)
  useEffect(() => { ensureStart(key) }, [ensureStart, key])
  const [pickedDay, setPicked] = useState<string | undefined>()
  const [lacking, setLacking] = useState<{ log: ExerciseLog; i: number; used: string[] }>() // "I don't have it"
  const [mid, setMid] = useState<{ what: 'end' | 'more' | 'pick'; held: boolean }>() // end early, or add time
  const train = (useLocation().state as { train?: string } | null)?.train === todayStr // they said yes on a rest day
  const [pickedNo, setNo] = useState<number | undefined>(train ? 2 : undefined) // which workout of the day: 2 is the first extra one
  const [starting, setStarting] = useState<'gym' | 'list' | undefined>()
  const [liftOpen, setLiftOpen] = useState(false)
  const [calc, setCalc] = useState(false)
  const [menu, setMenu] = useState(false) // the simple layout: what is not needed every day
  const [details, setDetails] = useState(false)
  const [before, setBefore] = useState<SessionLog | undefined>() // their own version, while they look at another recommendation
  const history = useMemo(() => withLiftLogs(sessions, logs), [sessions, logs])
  // "I'm at the gym" (lib/atgym.ts): open the start screen, or go back into the workout that is going. Once, so Back and a reload do not repeat it.
  const [params, setParams] = useSearchParams(), go = params.has('go')
  useEffect(() => {
    if (!go) return
    setParams({}, { replace: true })
    const st = useStore.getState()
    if (!isComplete(st.profile)) return
    const g = atGym(st, st.profile, todayStr)
    setPicked(todayStr)
    if (g.do === 'look') return
    setNo(g.no)
    if (g.do === 'start') setStarting('gym')
    else updateSession(sessionKey(todayStr, g.no), (x) => ({ ...x, gymOn: true }))
  }, [go, setParams, todayStr, updateSession])
  if (!isComplete(profile)) return <Navigate to="/quiz" replace />
  const p = profile

  const start = s.programStart ?? key
  const weekNo = programWeek(start, key)
  const deload = isDeloadWeek(weekNo)
  const wk = planWeek({ ...weekArgs(s, key), profile: p, baseKcal: 0, baseProtein: 0, deload, weekNo })
  const lifting = wk.days.filter((d) => d.focus !== 'Rest')

  if (lifting.length === 0) {
    return (
      <Screen title="Workout" kicker={greet(p.name)}>
        <Card><p className="font-semibold">No lifting planned</p><p className="mt-1 text-sm text-muted">Your plan is sports only. Change it in Settings, then Your answers.</p>
          <LinkButton to="/answers" className="mt-3" block>Your answers</LinkButton></Card>
        <OwnDayButton date={todayStr} />
        <RecoveryCard />
        <AbsCard />
      </Screen>
    )
  }
  const did = trainedDays(s)
  // on a day off the page opens on today, not on the next workout, unless one is going
  const off = wk.days.find((d) => d.date === todayStr), going = lifting.some((d) => isStarted(sessions[d.date]) && !sessions[d.date].finishedAt)
  const picked = pickedDay ?? (off?.focus === 'Rest' && (off.holiday || !going) ? todayStr : undefined)
  const showDay = (d: string | undefined) => { setPicked(d); setNo(undefined) }
  const strip = (selected: string) => (
    <div data-help="week"><WeekStrip days={wk.days} selected={selected} today={todayStr} done={(d) => did.has(d.date)} extra={(d) => !!boostOn(s.planner, goals, d.date)} onPick={(d) => showDay(d.date)} /></div>
  )
  const extras = extrasOn(sessions, picked ?? todayStr), no = pickedNo ?? extras.find((x) => isStarted(x) && !x.finishedAt)?.no ?? 1, extra = no > 1
  const rest = picked ? wk.days.find((d) => d.date === picked && d.focus === 'Rest') : undefined
  if (rest && !extra) {
    const next = lifting.find((d) => d.date > rest.date), asks = rest.date === todayStr && !rest.holiday && !rest.cardio && !did.has(todayStr)
    const cardio = rest.cardio ? cardioSession(rest.cardio, { gentle: p.goal === 'cut' && isHeavyBeginner(p), week: weekNo, gear: cardioGear(p) }) : undefined
    return (
      <Screen title={cardio ? cardio.title : rest.holiday ? 'Off day' : 'Rest day'} kicker={`${rest.date === todayStr ? 'Today' : `${rest.name} ${rest.date.slice(5)}`} · ${greet(p.name)}`} subtitle={deload ? `Deload week ${weekNo}` : `Week ${weekNo}`} action={<MaxButton />}>
        {rest.date === todayStr ? <HolidayCard p={p} date={todayStr} /> : null}
        <SeasonCard />
        {strip(rest.date)}
        {rest.date >= todayStr && !did.has(rest.date) && <OwnDayButton date={rest.date} />}
        {rest.date === todayStr && <BoostToday p={p} onGo={() => setNo(2)} />}
        {!STEP.plan && rest.date === todayStr && <><RecoveryCard /><AbsCard /></>}
        <Card>
          <p className="font-semibold">{cardio ? `${cardio.mins} min: ${cardio.options.join(', ')}` : 'No workout planned'}</p>
          <p className="mt-1 text-sm text-muted">{cardio && rest.cardio ? cardio.how + paceLine(rest.cardio, paceOf(regularOf(seenDays(s.tracker, s.numbers, s.checks), todayStr), { age: p.age, health: s.health })) : 'Muscle grows while you recover. Hit your calories and protein.'}</p>
          {asks && <RestAsk p={p} date={todayStr} next={next && !isStarted(sessions[next.date]) ? next.date : undefined} onTrain={dayCap(p) > 1 ? () => { setPicked(todayStr); setNo(2) } : undefined} />}
          {rest.movedTo !== undefined && <p className="mt-2 text-sm">This day's workout moved to {wk.days[rest.movedTo].name}.</p>}
          {next && <Button block variant={asks ? 'secondary' : 'primary'} className="mt-4" onClick={() => showDay(next.date)}>See {next.name}: {dayTitle(next)}</Button>}
          <LinkButton to="/checkin?week=this" block className="mt-2">Change my days this week</LinkButton>
          <Why>Your workouts go on the days you said you are available. Rest between them is when you get stronger.</Why>
        </Card>
        {rest.date === todayStr && !rest.holiday && !asks && (liftOpen
          ? <ActivityLogCard lifting onSaved={() => setLiftOpen(false)} />
          : <div className="grid gap-2">{dayCap(p) > 1 && <Button variant="secondary" onClick={() => setNo(2)}>Do a workout anyway</Button>}<Button variant="ghost" size="sm" onClick={() => setLiftOpen(true)}>I already lifted today</Button></div>)}
        {STEP.plan && rest.date === todayStr && <><RecoveryCard /><AbsCard /></>}
      </Screen>
    )
  }
  const upcoming = lifting.find((d) => d.date >= todayStr) ?? lifting[lifting.length - 1]
  const date = extra ? picked ?? todayStr : picked && lifting.some((d) => d.date === picked) ? picked : (lifting.find((d) => d.date === todayStr) ?? upcoming).date
  const dayPlan = wk.days.find((d) => d.date === date)!
  // on a rest day the first one is simply an extra workout
  const nameNo = (n: number) => (dayPlan.focus !== 'Rest' ? `${ORDINAL[n]} workout` : n === 2 ? 'Extra workout' : `${ORDINAL[n - 1]} workout`)
  // an extra workout has the day to itself: nothing of the day's own plan counts for it
  const day: typeof dayPlan = extra ? { ...dayPlan, focus: 'Full body', label: nameNo(no), custom: undefined, merged: undefined, light: undefined, shrunk: false, doneBy: undefined } : dayPlan
  const skey = sessionKey(date, no), stored = sessions[skey]
  const session = isStarted(stored) ? stored : undefined // a draft (edited, not started) is not a workout yet
  const normal = activeTimes(p, timeOverride, todayStr), short = s.planner.slots[date]?.mins
  // a short gap in their calendar: the 45 or 30 minute version for that day only
  const times = extra ? { warmup: Math.min(5, normal.warmup), workout: Math.min(30, normal.workout), cooldown: 0 } : short && short < totalOf(normal) ? splitTotal(short) : normal

  const gp: GenProfile = { sex: p.sex, weightKg: p.weightKg, level: p.level, focus: sportFocus(p), equipment: p.equipment ?? [], gear: p.gear, injuries: p.injuries ?? [], sessionMins: times.workout, gentle: p.goal === 'cut' && isHeavyBeginner(p) && weekNo <= GENTLE_WEEKS, work: sportWork(p), volume: volumeFor(p, date) }
  const loadout: Loadout = { units, platesKg: p.platesKg ?? [], dumbbellsKg: p.dumbbellsKg ?? [], kettlebellsKg: p.kettlebellsKg ?? [] }
  const sameBefore = lifting.filter((d) => d.focus === day.focus && d.date < date).length
  const loadableOf = (id: string) => loadableFor(getExercise(id).equipment, loadout)

  // a plan the person built or imported: their exercises, sets, weights and blocks, not a generated day
  const parts = day.merged ?? []
  const own = parts.map((m) => customDayFor(customPlan, m.custom)).filter((d) => !!d)
  const cday = own.length ? mergeDays(own) : customDayFor(customPlan, day.custom)
  const weekStartDate = parseYmd(key)
  const refKg = (refDay: number, exId: string, name: string): number | undefined => {
    const ref = sessions[ymd(addDays(weekStartDate, refDay))]
    const e = ref?.exercises.find((x) => x.exId === exId || getExercise(x.exId).name === name)
    return e?.sets.length ? Math.max(...e.sets.map((x) => x.kg)) : undefined
  }
  // a workout they typed in for this day (lib/ownday.ts). It runs like any workout they saved.
  const keptOnes = readyOnes(myWorkouts), typed = extra ? undefined : keptOnes.find((w) => w.id === day.custom)
  const startKg = (id: string) => plan(getExercise(id), gp, { focus: 'Full body', deload: false, progress: {}, loadout }).target.kg
  const custom = cday ? toSession(cday, { loadout, progress, deload, startKg, refKg, asked: (eq, kg) => !!gearAsked[gearKey(eq, kg)] }, date) : undefined

  /** Sets from their last 3 workouts. Quiet on deload, light and Spent days. */
  const bad = !extra && date === todayStr && !session && isBadDay(checks[date], profile.age)
  const easyDay = extra || deload || !!day.shrunk || !!day.spent || bad
  const rotate = !cday && prefs.rotate !== false // their own plan is done the way they wrote it
  const suggested = (list: PlannedExercise[]): PlannedExercise[] => {
    if (easyDay || day.light || gp.volume === 'less') return list
    const planned = rotate ? rotatedSeconds(list) : list.reduce((n, x) => n + plannedSeconds(x), 0)
    const room = (extra: number) => planned + extra <= times.workout * 60
    return list.map((x) => {
      const one = ASSUMED_SET_SECONDS + restSeconds(x.exId)
      const n0 = x.sets.length
      const pref = x.source === 'plan' ? undefined : setsPref[x.exId]
      const n = pref === undefined || (pref > n0 && !room((pref - n0) * one)) ? n0 : pref
      return withSuggestion(x, suggestSets(x.exId, n, pastWith(x.exId, history, date), { loadable: loadableOf(x.exId), easyDay, fits: room((n - n0 + 1) * one) }))
    })
  }
  const appFocus = cday || typed ? focusOfGroups(groupsOfDay(day)) : (day.focus as Focus)
  const build = (o: { count?: number; avoid?: ReadonlySet<string> }) => suggested(bestVolume(gp, (gp) => {
    const make = (focus: Focus, sessionIndex: number) => generateSession(gp, { focus, sessionIndex, deload, swaps, progress, loadout, ...o })
    // two workouts on one day: the big lifts of both come first, and 8 exercises is plenty
    const planned = parts.length && !cday ? joinSessions(parts.map((m) => make(m.focus, m.index))).slice(0, rotate ? 8 : undefined) : make(appFocus, sameBefore)
    const shrunk = day.shrunk ? shrinkSets(planned, 'shrunk') : day.light ? shrinkSets(planned, 'light') : planned
    return rotate ? fitRotations(shrunk, times.workout) : fitToMinutes(shrunk, times.workout)
  }))
  const lctx: LayoutCtx = { gear: cardioGear(p), warmupMins: times.warmup, cooldownMins: times.cooldown }
  const drafted = (planned: PlannedExercise[], pick?: PickId): SessionLog => {
    const plain: SessionLog = { ...startSession(date, day.focus, planned, deload, Date.now()), started: false, ...(extra ? { no } : {}), ...(pick ? { pick } : {}) }
    if (!rotate) return plain
    const r = makeRotations(plain, layoutOf(plain, lctx))
    return { ...r.session, layout: r.layout }
  }
  const ownDay: SessionLog | undefined = custom && { ...custom.session, exercises: suggested(custom.planned).map((x, i) => ({ ...custom.session.exercises[i], ...(x.sugg ? { sugg: x.sugg } : {}) })), startedAt: Date.now() }
  // three workouts to choose from. With their own plan, that plan is always the first.
  const appPicks = extra || session || day.doneBy ? [] : recommend({ gp, mins: times.workout, rotate, make: build, sport: sportWork(p) ? sportText(p.sport) : undefined })
  const toCtx = { loadout, progress, deload, startKg, asked: (eq: 'kettlebells' | 'dumbbells', kg: number) => !!gearAsked[gearKey(eq, kg)] }
  const mine = custom ? { title: 'Your own plan', why: 'This is the workout you built or imported.', planned: custom.planned } : typed && { title: typed.name, why: 'This is the workout you put on this day.', planned: toSession(typed, { ...toCtx, refKg }, date).planned }
  const recs: Recommendation[] = mine
    ? [{ id: 'first' as const, ...mine }, ...appPicks.slice(0, 2).map((x, i) => ({ ...x, id: (['second', 'third'] as const)[i], ...(i ? {} : { title: 'Made by the app' }) }))]
    : appPicks
  const todays = [sessions[date], ...extrasOn(sessions, date)].filter((x): x is SessionLog => isStarted(x) && (x.no ?? 1) !== no)
  const nextNo = Math.max(1, ...extrasOn(sessions, date).filter(isStarted).map((x) => x.no)) + 1
  const around = (n: number) => { const d = wk.days.find((x) => x.date === ymd(addDays(parseYmd(date), n))); return d ? groupsOfDay(d) : [] }
  // an extra workout they added for a goal that is behind
  const forGoal = extra && !stored && no === 2 ? boostOn(s.planner, goals, date) : undefined, help = forGoal && helpFor(forGoal, p.injuries)
  const helped = forGoal && help?.kind === 'lift' ? helpWorkout(help.exId, { gp, loadout, progress, light: lightOn(s, p, help, date), best: bestReps(forGoal, goalSource, todayStr) }) : undefined
  const more = helped ? { ...helped, muscles: [`For your goal: ${goalName(forGoal!, units)}`] } : extra && !stored ? another({
    gp, loadout, progress, deload, no, done: todays.flatMap((x) => x.exercises.filter((e) => e.sets.length).map((e) => e.exId)),
    groups: logs.filter((l) => l.date === date && l.lift).flatMap((l) => l.lift!.groups), yesterday: around(-1), tomorrow: around(1),
  }) : undefined
  // the day as a list and a table: the saved draft if there is one, otherwise built fresh
  const kept = keptOnes.find((w) => w.id === (stored ? stored.saved?.id : typed?.id))
  const loadSaved = (w: SavedWorkout): SessionLog => fromSaved(w, toCtx, lctx, date, no)
  // they edited the saved workout after this draft was made from it: use the newest version
  const newest = !session && kept && kept.at !== stored?.saved?.at ? loadSaved(kept) : undefined
  const made: SessionLog = newest ?? stored ?? ownDay ?? (more ? drafted(more.planned) : undefined) ?? drafted(recs[0]?.planned ?? build({}))
  const madeLayout = layoutOf(made, lctx)
  // a bad night or a very sore body: one set less, unless they want it all
  const { session: view, layout } = bad ? trimDay(made, madeLayout) : { session: made, layout: madeLayout }
  const preview = session ? [] : view.exercises
  const begin = (x: SessionLog, l: Layout, picks: Record<string, ExerciseLog>) => {
    unlockAudio()
    putSession({ ...x, layout: l, off: undefined, pick: undefined, started: true, gymOn: starting === 'gym', startedAt: Date.now() })
    // a weight they set themselves is their set weight from now on (a deload or lighter day never changes it)
    // and a weight they picked under a lighter "alone" target does not lower the real one either
    if (!deload) for (const e of Object.values(picks)) if (!e.lighter && !e.push && !(e.base && e.target.kg < e.base.kg)) setProgress(e.exId, { kg: e.target.kg, reps: e.target.reps })
    for (const e of x.exercises) {
      if (e.push) setPush(e.exId, { ...pushes[e.exId], last: date })
      const n = easyDay || day.light ? undefined : rememberSets(e, pastWith(e.exId, history, date)[0])
      if (n) setSetsPref(e.exId, n)
    }
    setStarting(undefined)
  }
  /** After a rating, a test answer or a fix: remember the next target and the estimated max. */
  const learned = (next: SessionLog, i: number) => {
    const { session: s2, max } = applyMax(next, i, maxes[next.exercises[i].exId], date)
    updateSession(skey, () => s2)
    if (max) setMax(next.exercises[i].exId, max)
  }
  const rate = (i: number, r: Rating) => {
    if (!session) return
    const e = session.exercises[i]
    const { session: next, result } = rateExercise(session, i, r, { loadable: loadableOf(e.exId), level: p.level })
    learned(next, i)
    if (!session.deload && !e.lighter) setProgress(e.exId, result.target)
    // a jump that was too much waits 2 weeks before we offer it again
    if (e.push) setPush(e.exId, { last: date, ...(result.target.kg === e.push.from.kg ? { quiet: inTwoWeeks(date) } : {}) })
  }
  const felt = (i: number, r: Rating) => { if (session) updateSession(skey, (x) => answerFelt(x, i, r, loadableOf(x.exercises[i].exId))) }
  const left = (i: number, n: number | TryAnswer) => {
    if (!session) return
    const c = { loadable: loadableOf(session.exercises[i].exId), level: p.level }
    const next = typeof n === 'number' ? answerLeft(session, i, n, c) : answerTry(session, i, n, c)
    if (next.exercises[i].test?.left === undefined) return updateSession(skey, () => next) // one more try
    learned(next, i)
    const t = next.exercises[i].next
    if (t && !session.deload) setProgress(next.exercises[i].exId, t)
  }
  const finish = () => {
    if (!session) return
    const done = finishSession(useStore.getState().sessions[skey], Date.now()) // the newest copy: gym mode may have just changed it
    savePartners(partnerWeights(done))
    updateSession(skey, () => done)
    for (const [id, t] of Object.entries(unratedTargets(done))) setProgress(id, t)
  }
  const making = view.pick === 'own' && !session
  const editDay = (f: (x: SessionLog, l: Layout) => { session: SessionLog; layout: Layout }) => { setBefore(undefined); const r = f(view, layout); putSession({ ...r.session, layout: r.layout }) }
  /** An exercise the way the app would plan it today. */
  const planOne = (id: string): PlannedExercise => {
    const x = plan(getExercise(id), gp, { focus: appFocus, deload: deload || !!session?.deload, progress, loadout })
    return day.shrunk ? shrinkSets([x], 'shrunk')[0] : day.light ? shrinkSets([x], 'light')[0] : x
  }
  const choosePick = (id: PickId) => {
    setBefore(stored)
    const rec = recs.find((x) => x.id === id)
    if (id === 'own') putSession(drafted([], 'own'))
    else if (id === 'first' || !rec) dropDraft(skey)
    else putSession(drafted(rec.planned, id))
  }
  // ---- keeping a workout under a name
  const undoPick = before && before.date === date && (before.no ?? 1) === no ? () => { putSession(before); setBefore(undefined) } : undefined
  const asSaved = (x: SessionLog, l: Layout, name: string, was?: SavedWorkout) => toSaved(x, l.blocks, { name, was, easy: !!day.shrunk || !!day.light })
  const useSaved = (w: SavedWorkout) => { setBefore(stored); putSession(loadSaved(w)) }
  const saveNew = (name: string) => {
    const d = asSaved(made, madeLayout, name, kept), w: SavedWorkout = { ...d, id: kept ? uid('w') : d.id, at: Date.now() }
    setMyWorkouts((l) => [...l, w])
    if (session) updateSession(skey, (x) => ({ ...x, saved: { id: w.id, at: w.at } }))
    else { setBefore(undefined); putSession({ ...made, layout: madeLayout, pick: 'own', saved: { id: w.id, at: w.at } }) }
    toast(`${name} is saved. Find it under My workouts.`)
  }
  const saveAgain = () => {
    if (!kept) return
    const at = Date.now()
    setMyWorkouts((l) => l.map((w) => (w.id === kept.id ? { ...asSaved(made, madeLayout, kept.name, kept), id: kept.id, at, ...(w.edit ? { edit: w.edit } : {}) } : w)))
    putSession({ ...made, layout: madeLayout, saved: { id: kept.id, at } })
    toast(`${kept.name} is saved.`)
  }
  const freshKept = !session && kept ? loadSaved(kept) : undefined
  const keptChanged = !!kept && !!freshKept && !sameWorkout(asSaved(made, madeLayout, kept.name, kept), asSaved(freshKept, layoutOf(freshKept, lctx), kept.name, kept))
  const tickExercises = (ids: string[], row?: string, complex?: boolean) => editDay((x, l) => {
    const logFor = (id: string) => x.off?.find((e) => e.exId === id) ?? toLog(planOne(id))
    const r = row ? addToRow(x, l, row, ids.map(logFor), !cday, complex) : ids.reduce((q, id) => tickOn(q.session, q.layout, logFor(id), { rotate, light: !cday }), { session: x, layout: l })
    return making ? withEnds(r, lctx, kept) : r
  })
  const tradeExercise = (i: number, id: string) => {
    const cur = view.exercises[i], from = cur.swappedFrom ?? cur.exId
    editDay((x, l) => {
      const r = trade(x, l, i, planOne(id)), row = l.blocks.find((b) => isComplex(b, x) && b.items.some((it) => it.type === 'lift' && it.ex === i))
      return row ? setComplex(r.session, r.layout, row.id, true) : r // the new move uses the same bell
    })
    // the same muscle again: remember it, the way Swap does
    if (!cday && !cur.alts && id !== from && getExercise(id).primary[0] === getExercise(from).primary[0]) setSwap(from, id)
  }
  const setRotate = (on: boolean) => {
    if (!cday) setPrefs({ rotate: on ? undefined : false })
    if (!cday && !stored) return // nothing changed by hand, so it is simply built again
    editDay((x, l) => (on ? makeRotations(x, l) : { session: x, layout: splitRotations(x, l) }))
  }
  const logNext = (i: number) => updateSession(skey, (x) => { const e = x.exercises[i]; const pl = nextSet(e)!; return logInList(x, layoutOf(x, lctx), i, { reps: pl.reps, kg: pl.kg }, Date.now()) })
  /** "Do you have a 35 lb kettlebell?" Yes adds it to their equipment. Either answer is remembered. */
  const answerGear = (i: number, yes: boolean) => {
    const need = session?.exercises[i]?.need
    if (!need) return
    markGearAsked(gearKey(need.eq, need.kg))
    if (yes) {
      const key = need.eq === 'kettlebells' ? 'kettlebellsKg' : 'dumbbellsKg'
      setAnswer(key, [...new Set([...(p[key] ?? []), need.kg])].sort((a, b) => a - b))
      if (p.gear && !p.gear.includes(need.eq)) setGear({ gear: [...p.gear, need.eq] })
      else if (!(p.equipment ?? []).includes(need.eq)) setAnswer('equipment', normalizeGear([...(p.equipment ?? []), need.eq]) as Equipment[])
    }
    updateSession(skey, (x) => ({ ...x, exercises: x.exercises.map((e, k) => (k === i ? { ...e, need: undefined } : e)) }))
  }
  const showGym = !!session && !!session.gymOn
  const noteOf = (i: number): string | undefined => { const it = layout.blocks.flatMap((b) => b.items).find((x) => x.type === 'lift' && x.ex === i); return it && it.type === 'lift' ? it.extra?.note : undefined }
  const swap = (i: number) => {
    if (!session) return
    const cur = session.exercises[i]
    const orig = cur.swappedFrom ?? cur.exId
    const nextId = nextSwap(cur.exId, orig, session.exercises.map((e) => e.exId), gp, cur.alts)
    if (!nextId) return
    const planned = plan(getExercise(nextId), gp, { focus: day.focus as Focus, deload: session.deload, progress, loadout })
    const kept = day.shrunk ? shrinkSets([planned], 'shrunk')[0] : day.light ? shrinkSets([planned], 'light')[0] : planned
    updateSession(skey, (x) => trade(x, layoutOf(x, lctx), i, kept).session)
    if (nextId !== orig && !cur.alts) setSwap(orig, nextId)
  }
  const lack = (i: number) => setLacking({ log: view.exercises[i], i, used: view.exercises.map((e) => e.exId) })
  /** Take what is missing off their equipment, and replace everything today that needed it. Started exercises stay. */
  const replaceMissing = (i: number, id: string, missing: GearId[]): Change[] => {
    const also = alsoMissing(view.exercises, i, id, gp, missing, loadout)
    const all: Change[] = [{ i, from: view.exercises[i].exId, to: id }, ...also]
    const swapAll = (x: SessionLog, l: Layout) => all.reduce((r, c) => (c.to ? trade(r.session, r.layout, c.i, planOne(c.to)) : r), { session: x, layout: l })
    if (missing.length) setGear({ gear: gearOf(p).filter((g) => !missing.includes(g)) }) // this also drops prepared workouts that used it
    if (customPlan && cday && missing.length) s.setCustomPlan(replaceInPlan(customPlan, all))
    if (session) updateSession(skey, (x) => swapAll(x, layoutOf(x, lctx)).session)
    else { const r = swapAll(view, layout); putSession({ ...r.session, layout: r.layout }) }
    return also
  }
  // ---- changing a workout that is going. The clocks wait while they choose.
  const moreCtx: MoreCtx = { gp, loadout, progress, deload: deload || !!session?.deload, easy: easyDay || !!session?.trimmed, rotate }
  const openMid = (what: 'end' | 'more') => {
    if (!session) return
    const hold = !!session.gymOn && !session.pausedAt && !!(session.clock || session.run)
    if (hold) updateSession(skey, (x) => pauseSession(x, Date.now()))
    setMid({ what, held: hold })
  }
  /** Close it with a change, or with none. A pause of their own stays. */
  const closeMid = (f: (x: SessionLog, l: Layout) => SessionLog = (x) => x) => {
    const resume = !!mid?.held
    updateSession(skey, (x) => { const y = resume ? resumeSession(x, Date.now()) : x; return f(y, layoutOf(y, lctx)) })
    setMid(undefined)
  }
  const moveTargets = wk.days.filter((d) => d.focus === 'Rest' && (!d.off || d.holiday) && d.date >= todayStr)
  const movedHere = Object.entries(moves).find(([, to]) => to === date)
  const prog = session ? sessionProgress(session) : undefined
  const stats = session?.finishedAt ? sessionStats(session) : undefined
  const run = session ? runningOrder(session, layoutOf(session, lctx)) : undefined
  const activeIdx = run?.next ?? -1
  const free = !session && !day.doneBy
  const otherPicks = free && <>
          {recs.length > 1 && <WorkoutPicks list={recs} pick={stored?.pick ?? 'first'} saved={!!kept} onPick={choosePick} onUndo={undoPick} />}
          <SavedPicks list={keptOnes} now={kept?.id} onPick={useSaved} onUndo={recs.length > 1 ? undefined : undoPick} />
  </>
  const setsTable = free && preview.length > 0 && <div data-help="table">
            <Button variant="secondary" block aria-expanded={details} icon={details ? 'up' : 'down'} onClick={() => setDetails(!details)}>Sets, rest and times</Button>
            {details && <div className="mt-3"><DayTable session={view} layout={layout} prefs={prefs} units={units} live={false} locked={false} onEdit={editDay} onPrefs={setPrefs} onLogNext={logNext} /></div>}
          </div>
  const already = free && !extra && date === todayStr && (liftOpen
            ? <ActivityLogCard lifting onSaved={() => setLiftOpen(false)} />
            : <div className="grid gap-2"><Button variant="ghost" size="sm" onClick={() => setLiftOpen(true)}>I already lifted today</Button><SpentButton /></div>)
  const moveCard = free && !extra && moveTargets.length > 0 && (
            <Card>
              <h3 className="font-bold">Move to another day</h3>
              <div className="mt-2 flex flex-wrap gap-2" role="group" aria-label="Move workout">
                {moveTargets.map((d) => (
                  <Button key={d.date} variant="secondary" size="sm" onClick={() => { moveWorkout(date, d.date); showDay(d.date) }}>
                    {d.name}
                  </Button>
                ))}
              </div>
              {movedHere && <Button variant="ghost" size="sm" icon="undo" className="mt-1" onClick={() => { undoMove(date); showDay(movedHere[0]) }}>Undo move</Button>}
              <Why>One tap moves the whole workout to a rest day this week.</Why>
            </Card>
          )
  const maxAsk = !session && !day.doneBy && !customPlan && !easyDay && (!strength ? Object.keys(sessions).length > 0 && (
        <Card tone="hero">
          <h2 className="font-bold">Find your maxes?</h2>
          <p className="mt-1 text-sm text-muted">A max is the heaviest weight you can lift once. This week you find it on your main lifts, and every weight after that fits you.</p>
          <div className="mt-3 flex gap-2"><Button size="sm" onClick={() => setStrength({ since: todayStr })}>Yes, this week</Button><Button size="sm" variant="secondary" onClick={() => setStrength({})}>No thanks</Button></div>
          <Why>You can start it any time later in Settings, under Training.</Why>
        </Card>
      ) : testWeekOn({ strength, date }) && (
        <Card tone="hero">
          <h2 className="font-bold">Find your max week</h2>
          <p className="mt-1 text-sm text-muted">A max is the heaviest weight you can lift once. The start screen shows which main lifts you can test today.</p>
          <Button size="sm" variant="ghost" className="mt-1" onClick={() => setStrength({})}>Skip it</Button>
        </Card>
      ))
  const extraCards = date === todayStr && !making && (!session || !!session.finishedAt) && <><AbsCard /><RecoveryCard /></>
  const install = !session && Object.keys(sessions).length === 0 && <InstallCard />
  const timeBanner = !extra && <TimeBanner short={times !== normal ? times : undefined} />

  const when = day.date === todayStr ? 'Today' : `${day.name} ${day.date.slice(5)}`
  const restFor = session && lastLogged(session)

  return (
    <Screen title={making ? kept?.name ?? 'Your own workout' : `${day.label ?? `${day.focus} workout`}${day.light ? ' (light)' : ''}`} kicker={`${when} · ${greet(p.name)}`}
      subtitle={deload ? `Deload week ${weekNo}` : `Week ${weekNo}`} action={STEP.plan ? <div className="flex gap-2">{!making && <MaxButton />}{free && <IconButton icon="more" label="More for this workout" data-help="wmore" onClick={() => setMenu(true)} />}</div> : making ? undefined : <MaxButton />}>
      {!making && !(session && isStarted(session)) && <SeasonCard />}
      {session && <RestTimer
        endsAt={session.restEndsAt}
        total={restFor === undefined ? 90 : restNow(session, layoutOf(session, lctx), restFor)}
        onSkip={() => updateSession(skey, (x) => ({ ...x, restEndsAt: undefined }))}
        onAdd={() => updateSession(skey, (x) => ({ ...x, restEndsAt: (x.restEndsAt ?? Date.now()) + 30000 }))}
      />}
      {lacking && <MissingSheet log={lacking.log} used={lacking.used} gp={gp} loadout={loadout} onUse={(id, missing) => replaceMissing(lacking.i, id, missing)} onClose={() => setLacking(undefined)} />}
      {showGym && session && (
        <GymMode session={session} layout={layoutOf(session, lctx)} units={units} prefs={prefs} loadable={loadableOf} allSessions={history}
          change={(f) => updateSession(skey, f)}
          onRate={rate}
          onSwap={swap} canSwap={(i) => canSwap(session.exercises, i, gp)} onLack={lack}
          onChange={openMid}
          onClose={() => updateSession(skey, (x) => ({ ...x, gymOn: false }))}
          onFinish={finish} onFelt={felt} onLeft={left} onPrefs={setPrefs} typed={s.typedMax} me={p.name ?? ''} partnerKgFor={(n) => savedKg(partners, n)}
          onLeave={(id) => { savePartners(partnerWeights(session)); updateSession(skey, (x) => leaveCrew(x, id)) }} />
      )}

      {session && !session.finishedAt && mid?.what === 'end' && (
        <EndSheet session={session} layout={layoutOf(session, lctx)} gym={showGym} onClose={() => closeMid()} onMore={() => setMid({ ...mid, what: 'more' })}
          onRow={() => { closeMid((x, l) => endEarly(x, l, 'row')); toast('We stop after this one.') }}
          onCool={() => closeMid((x, l) => ({ ...endEarly(x, l, 'all'), gymOn: true }))}
          onFinish={() => { closeMid((x, l) => endEarly(x, l, 'all')); finish() }}
          onLater={() => closeMid((x) => ({ ...x, gymOn: false, run: undefined, clock: undefined }))} />
      )}
      {session && !session.finishedAt && mid?.what === 'more' && (
        <MoreSheet session={session} layout={layoutOf(session, lctx)} ctx={moreCtx} onClose={() => closeMid()} onPick={() => setMid({ ...mid, what: 'pick' })}
          onBack={() => closeMid(keepGoing)}
          onAdd={(m) => { closeMid((x, l) => extend(x, l, m.day)); toast(`Added about ${fmtMinutes(m.sec)}.`) }} />
      )}
      {session && !session.finishedAt && mid?.what === 'pick' && (
        <AddSheet title="Add exercises" used={session.exercises.map((e) => e.exId)} have={0} gp={gp} loadout={loadout} onClose={() => closeMid()}
          onAdd={(ids) => { updateSession(skey, (x) => { const l = layoutOf(x, lctx); return extend(x, l, addMoves(x, l, ids, moreCtx)) }); toast(ids.length === 1 ? 'Added 1 exercise.' : `Added ${ids.length} exercises.`) }} />
      )}
      {strip(date)}
      {!extra && !session && !day.doneBy && date >= todayStr && <OwnDayButton date={date} />}
      {date === todayStr && !extra && (!session || !!session.finishedAt) && <BoostToday p={p} onGo={session?.finishedAt || dayPlan.doneBy ? () => { setNo(2); window.scrollTo(0, 0) } : undefined} />}
      {!STEP.plan && extraCards}
      {(extra || extras.length > 0) && <Segmented label="Workout of the day" value={String(no)} onChange={(v) => setNo(Number(v))} options={[
        ...(dayPlan.focus !== 'Rest' ? [{ v: '1', label: dayTitle(dayPlan) }] : []), ...[...new Set([...extras.map((x) => x.no), ...(extra ? [no] : [])])].sort().map((n) => ({ v: String(n), label: nameNo(n) }))]} />}
      {more && more.planned.length > 0 && <Card><h2 className="font-bold">{more.muscles.join(', ')}</h2><p className="mt-1 text-sm text-muted">{more.why} Change anything you like below.</p></Card>}

      {deload && (
        <Card tone="hero">
          <p className="font-bold text-accent">Deload week</p>
          <p className="text-sm text-muted">Same exercises, 2 sets each, same weights. Easy on purpose so you come back stronger.</p>
          <Why>Every 5th week has about 60% of the normal sets. Muscles grow while you recover, and a lighter week stops tiredness building up.</Why>
        </Card>
      )}

      {!STEP.plan && timeBanner}
      {!STEP.plan && install}

      {!session && <HealthWait />}
      {starting && !mayStart(s.health, todayStr) && <HealthCheck minor={p.age < 18} onOk={() => toast('Thanks. Here is your workout.')} onClose={() => setStarting(undefined)} />}
      {starting && mayStart(s.health, todayStr) && <StartScreen session={view} layout={layout} prefs={prefs} units={units} loadable={loadableOf} onPrefs={setPrefs} onCancel={() => setStarting(undefined)} onStart={begin}
        onStay={(id) => setPush(id, { ...pushes[id], quiet: inTwoWeeks(date) })}
        me={p.name ?? ''} partners={partners}
        coach={{ gp, age: p.age, date, easyDay, history, progress, pushes, maxes, strength: s.health?.see ? undefined : strength, logFor: (id, from) => ({ ...toLog(plan(getExercise(id), gp, { focus: day.focus as Focus, deload, progress, loadout }), from.swappedFrom ?? from.exId), ...(from.alts ? { alts: from.alts } : {}), ...(from.home ? { home: from.home } : {}) }) }} />}

      {!STEP.plan && maxAsk}

      {!session && day.doneBy && (
        <Card tone="hero">
          <div className="flex items-center gap-2 text-accent"><Icon name="check" size={22} /><p className="text-lg font-extrabold">Done</p></div>
          <p className="mt-1 text-sm text-muted">You logged a lift ({day.doneBy}) that counts as this workout. Remove the log on your Plan tab if that changes.</p>
          <LinkButton to="/plan" block className="mt-3">Back to my plan</LinkButton>
        </Card>
      )}

      {!session && !day.doneBy && (
        <>
          {!STEP.plan && otherPicks}
          <Card tone="hero">
            <div className="flex gap-3">
              <Stat label="Exercises" value={preview.length} />
              <Stat label="Sets" value={preview.reduce((n, e) => n + e.plan.length, 0)} />
            </div>
            {preview.length === 0 && <p className="mt-3 text-sm">Add at least one exercise below, then start.</p>}
            <Button size="lg" block disabled={preview.length === 0} className="mt-4" icon="bolt" data-help="gym" onClick={() => { unlockAudio(); setStarting('gym') }}>Start gym mode</Button>
            {!STEP.plan && <Button variant="secondary" block disabled={preview.length === 0} className="mt-2" onClick={() => setStarting('list')}>Start in list view</Button>}
            {stored && <Button variant="ghost" block size="sm" className="mt-1" onClick={() => dropDraft(skey)}>Reset my changes</Button>}
            <Why>{making ? 'You choose the exercises. We fill in sets, reps and weights from your level and your equipment, and you can change those too. ' : ''}Built from your level ({p.level}), your equipment, your sore spots, and your times: {times.warmup} min warm-up, {times.workout} min workout, {times.cooldown} min cool-down. Smaller exercises drop first if time is short, and the big lifts stay.{hasRotations(layout) ? ' Exercises for different muscles rotate, so one muscle rests while the next one works.' : ''} Rep ranges: 6-10 on big lifts, 8-12 on the rest.</Why>
          </Card>
          {!STEP.plan && !extra && date === todayStr && <DayCheckCard workout />}
          {STEP.plan && (recs.length > 1 || keptOnes.length > 0) && <Fold help="change" title="Change workout" note={making ? kept?.name ?? 'Your own workout' : recs.find((x) => x.id === (stored?.pick ?? 'first'))?.title} icon="list">{otherPicks}</Fold>}
          <div id="checklist" className="scroll-mt-4"><WorkoutChecklist key={`${date}-${stored?.pick ?? 'first'}-${kept?.id ?? ''}`} session={view} layout={layout} units={units} gp={gp} loadout={loadout} own={!!cday}
            onTick={tickExercises} onComplex={(id, on) => editDay((x, l) => setComplex(x, l, id, on, (exId) => toLog(planOne(exId))))} onEdit={editDay} onUntick={(i) => editDay((x, l) => tickOff(x, l, i, making))} onTrade={tradeExercise} onRotate={setRotate} onLack={lack} /></div>
          {stored && preview.length > 0 && <SaveWorkout key={`${skey}-${kept?.id ?? ''}`} all={keptOnes} saved={kept} changed={keptChanged} onNew={saveNew} onAgain={saveAgain} onUndo={() => kept && putSession(loadSaved(kept))} />}
          {!STEP.plan && setsTable}
          {!STEP.plan && already}
          {!STEP.plan && moveCard}
        </>
      )}

      {STEP.plan && maxAsk}
      {STEP.plan && timeBanner}
      {STEP.plan && install}
      {STEP.plan && extraCards}
      {STEP.plan && menu && free && createPortal(<Sheet title="More for this workout" onClose={() => setMenu(false)}>
        <Button variant="secondary" block icon="list" disabled={preview.length === 0} onClick={() => { setMenu(false); setStarting('list') }}>Start in list view</Button>
        {setsTable}
        {!extra && date === todayStr && dayPlan.focus !== 'Rest' && <WorkoutTime p={p} date={date} />}
        {moveCard}
        {!extra && date === todayStr && <DayCheckCard workout />}
        {already}
        {(gp.equipment.includes('barbell') || loadout.platesKg.length > 0) && <Button variant="secondary" block onClick={() => setCalc(true)}>Plate calculator</Button>}
      </Sheet>, document.body)}

      {session && (
        <DayTable session={session} layout={layoutOf(session, lctx)} prefs={prefs} units={units} live={tableMode(session) === 'live'} locked={tableMode(session) === 'done'}
          onEdit={(f) => updateSession(skey, (x) => { const r = f(x, layoutOf(x, lctx)); return { ...r.session, layout: r.layout } })} onPrefs={setPrefs} onLogNext={logNext} />
      )}

      {session && !session.finishedAt && (
        <Button size="lg" block icon="bolt" onClick={() => { unlockAudio(); updateSession(skey, (x) => ({ ...x, gymOn: true })) }}>Open gym mode</Button>
      )}
      {session && !session.finishedAt && (
        <div className="grid grid-cols-[repeat(auto-fit,minmax(8rem,1fr))] gap-2"><Button variant="secondary" onClick={() => openMid('end')}>End early</Button><Button variant="secondary" onClick={() => openMid('more')}>Add time</Button></div>
      )}

      {session && prog && !stats && (
        <Card className="py-3!">
          <div className="mb-2 flex items-center justify-between text-sm"><span className="font-semibold">Progress</span><span className="tabular-nums text-muted">{prog.sets} of {prog.planned} sets</span></div>
          <ProgressBar value={prog.sets} max={prog.planned} label="Sets logged" />
        </Card>
      )}

      {stats && (
        <Card tone="hero">
          <div className="flex items-center gap-2 text-accent"><Icon name="trophy" size={22} /><p className="text-lg font-extrabold">Workout complete</p></div>
          <div className="mt-3 flex gap-3">
            <Stat label="Sets" value={stats.sets} />
            <Stat label="Time" value={stats.minutes} unit="min" />
          </div>
          <p className="mt-3 text-sm text-muted">Total lifted: {fmtWeight(stats.volumeKg, units)}.{stats.raised > 0 ? ` ${stats.raised} ${stats.raised === 1 ? 'exercise has' : 'exercises have'} earned more weight. We offer it next time.` : ' Keep the weights next time and add reps.'} Eat your protein today.</p>
          <LinkButton to="/plan" block className="mt-3">Back to my plan</LinkButton>
        </Card>
      )}
      {stats && session && <SoreCard sore={session.sore} onChange={(sore) => updateSession(skey, (x) => ({ ...x, sore }))} />}
      {stats && session && !kept && !cday && <SaveWorkout all={keptOnes} onNew={saveNew} />}
      {stats && session && <><FixWorkout key={skey} session={session} /><LinkButton to={`/history?w=${encodeURIComponent(skey)}`} block variant="ghost">Wrong day, or delete this workout</LinkButton></>}

      {session && !session.finishedAt && !session.crew && (
        <Card><div className="mb-2 flex flex-wrap items-center justify-between gap-2"><h2 className="font-bold">Add an exercise</h2><LinkButton to="/exercises" size="sm" variant="ghost">Look one up</LinkButton></div>
          <ExerciseFinder gp={gp} loadout={loadout} used={session.exercises.map((e) => e.exId)} canRemove={false}
            onChoose={(id) => updateSession(skey, (x) => { const r = tickOn(x, layoutOf(x, lctx), toLog(planOne(id)), { rotate: false }); return { ...r.session, layout: r.layout } })} />
        </Card>
      )}

      {session && run!.order.map((i) => ({ e: session.exercises[i], i })).map(({ e, i }) => (
        <ExerciseCard
          key={`${i}-${e.exId}`} log={e} units={units} level={p.level} loadable={loadableOf(e.exId)} platesKg={loadout.platesKg}
          locked={!!session.finishedAt} active={i === activeIdx} index={i}
          onLog={(reps, kg) => updateSession(skey, (x) => logInList(x, layoutOf(x, lctx), i, { reps, kg }, Date.now()))}
          onUndo={() => updateSession(skey, (x) => undoSet(x, i))}
          onRate={(r) => rate(i, r)} onFelt={(r) => felt(i, r)} onLeft={(n) => left(i, n)} spot={session.start?.spot} max={maxes[e.exId]} past={pastLifts(e.exId, session, history, s.typedMax)} easyDay={session.deload || !!session.trimmed}
          onSwap={session.finishedAt ? undefined : canSwap(session.exercises, i, gp) ? () => swap(i) : undefined}
          onLack={session.finishedAt || !needsGear(e.exId) ? undefined : () => lack(i)}
          note={noteOf(i)}
          onGear={e.need ? (yes) => answerGear(i, yes) : undefined}
        />
      ))}

      {!(STEP.plan && free) && !session?.finishedAt && !day.doneBy && (gp.equipment.includes('barbell') || loadout.platesKg.length > 0) && <Button variant="secondary" block onClick={() => setCalc(true)}>Plate calculator</Button>}
      {calc && <PlateCalc platesKg={loadout.platesKg} units={units} onClose={() => setCalc(false)} />}

      {session && !session.finishedAt && prog && prog.sets > 0 && (
        <Button size="lg" block variant={prog.sets >= prog.planned ? 'primary' : 'secondary'} onClick={finish}>Finish workout</Button>
      )}
      {date === todayStr && (stats || day.doneBy) && !extrasOn(sessions, date).some((x) => isStarted(x) && !x.finishedAt) && (
        <AnotherWorkout p={p} no={nextNo} date={date} sets={todays.concat(session ?? []).reduce((n, x) => n + x.exercises.reduce((m, e) => m + e.sets.length, 0), 0)} onGo={() => { setNo(nextNo); window.scrollTo(0, 0) }} />
      )}
      {session && !session.finishedAt && <span className="sr-only"><Badge>{prog?.sets} sets</Badge></span>}
    </Screen>
  )
}
