import { needsGear } from '../lib/missing'
import Tip from './Tip'
import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import { getExercise, repUnit } from '../data/exercises'
import { fmtMinutes, type Layout, type Part } from '../lib/blocks'
import { keepGoing, leftSeconds } from '../lib/midway'
import { crewOn, finishTurn, joinCrew, sayTurn, turnLater, undoTurn, type Turn } from '../lib/crew'
import { LATE_MS, backAgain, loopDue, loopTick, ratingNow, startLoop, stopLoop, upNow, type Draft } from '../lib/loop'
import GymClock, { mmss } from './GymClock'
import { aimFor, bestsOf, justBeat, pastLifts } from '../lib/best'
import type { TypedMax } from '../lib/typedmax'
import { AimLine, BestCard, liftText } from './Best'
import { AutoLogged, HandsFree } from './LoopParts'
import Partners from './Partners'
import TurnScreen from './TurnScreen'
import {
  adjustClock, buildSteps, clearFinishedClock, clockLeftSec, endClock, finishTimedIfDone, gymBack, gymDone, gymLater, gymSkip,
  mainDone, pauseSession, pending, resumeSession, skipWarmup, startTimed, stepKey, stepStart, type Step,
} from '../lib/gym'
import { nextAbove, nextBelow, noLoadLabel } from '../lib/loading'
import type { Rating } from '../lib/progress'
import type { Prefs } from '../lib/prefs'
import { sessionStats, type SessionLog } from '../lib/session'
import { targetAfter } from '../lib/fix'
import PlateLine from './PlateLine'
import Demo from './Demo'
import { cardioClip, cardioVideo } from '../data/demos'
import FixWorkout from './FixWorkout'
import SoreCard from './SoreCard'
import TestPrompt from './TestPrompt'
import { isMain } from '../data/mainlifts'
import { testQuestion, type TryAnswer } from '../lib/strength'
import { setNote } from '../lib/coach'
import { effortText } from '../lib/spot'
import type { Units } from '../lib/types'
import { fmtMax, fmtWeight, showWeight, weightUnit } from '../lib/units'
import { beep, buzz, speak, unlockAudio } from '../lib/audio'
import { useWakeLock } from '../lib/useWakeLock'
import { cardFrom, lockHeld, lockKind, sendCard } from '../lib/lockcard'
import LockAsk from './LockAsk'
import { Button, ProgressBar, cx } from './ui'
import Icon from './Icon'

const PART_LABEL: Record<Part, string> = { warmup: 'Warm-up', workout: 'Workout', cooldown: 'Cool-down' }
const roundKg = (n: number) => Math.round(n * 100) / 100
const stepBtn = 'flex size-[min(3.5rem,72px)] shrink-0 items-center justify-center rounded-2xl border border-line bg-surface2 text-2xl font-bold transition active:scale-95 disabled:opacity-30'

interface Props {
  session: SessionLog
  layout: Layout
  units: Units
  prefs: Prefs
  loadable: (exId: string) => number[]
  allSessions: Record<string, SessionLog>
  change: (f: (s: SessionLog) => SessionLog) => void
  onRate: (i: number, r: Rating) => void
  onSwap: (i: number) => void
  /** "I don't have it" */
  onLack: (i: number) => void
  /** false when there is no other exercise to swap to */
  canSwap: (i: number) => boolean
  onClose: () => void
  onFinish: () => void
  /** end early, or add time */
  onChange: (what: 'end' | 'more') => void
  onFelt: (i: number, r: Rating) => void
  onLeft: (i: number, n: number | TryAnswer) => void
  onPrefs: (p: Partial<Prefs>) => void
  /** a partner's weights from earlier workouts, by first name */
  partnerKgFor: (name: string) => Record<string, number>
  onLeave: (id: string) => void
  /** best sets they typed in themselves */
  typed: readonly TypedMax[]
  /** the phone owner's first name */
  me: string
}

export default function GymMode({ session, layout, units, prefs, loadable, allSessions, change, onRate, onSwap, onLack, canSwap: swapOk, onClose, onFinish, onChange, onFelt, onLeft, onPrefs, partnerKgFor, onLeave, typed, me }: Props) {
  const steps = useMemo(() => buildSteps(layout, session), [layout, session])
  const left = useMemo(() => pending(session, steps), [session, steps])
  const cur = left[0]
  const total = steps.length
  const doneCount = total - left.length
  const question = session.finishedAt ? undefined : testQuestion(session)
  const paused = !!session.pausedAt
  const [now, setNow] = useState(() => Date.now())
  const rateIdx = ratingNow(session, layout, steps, now)
  const turn = session.finishedAt ? undefined : upNow(session, steps, layout, now)?.turn
  const running = !!session.run
  const hands = prefs.handsFree !== false
  // what the plus and minus buttons say right now, for when the timer logs the set
  const draft = useRef<Draft | undefined>(undefined)
  const onDraft = useCallback((d: Draft | undefined) => { draft.current = d }, [])
  const wake = useWakeLock(!session.finishedAt)

  // the clock is worked out from a saved end time, so a locked phone or a reload never loses it
  useEffect(() => {
    const t = setInterval(() => setNow(Date.now()), 250)
    const onVis = () => setNow(Date.now())
    document.addEventListener('visibilitychange', onVis)
    return () => { clearInterval(t); document.removeEventListener('visibilitychange', onVis) }
  }, [])

  // the phone is locked, or they left the app: the next set goes on the lock screen (Android)
  const toLock = useRef<() => void>(() => undefined)
  useEffect(() => { toLock.current = () => { if (prefs.lockCard !== false) sendCard(cardFrom(session, layout, { units, loadable, draft: draft.current, sound: prefs.beep }, Date.now())) } })
  useEffect(() => {
    const onHide = () => { if (document.visibilityState === 'hidden') toLock.current() }
    document.addEventListener('visibilitychange', onHide)
    return () => document.removeEventListener('visibilitychange', onHide)
  }, [])

  const clock = session.clock
  const secLeft = clockLeftSec(clock, now)
  const resting = !!clock && clock.kind !== 'work'
  const timedRunning = !!clock && clock.kind === 'work'

  // the start loop: work, rest, next exercise, on and on until something needs an answer
  useEffect(() => {
    const at = Date.now()
    if (lockHeld()) return // the lock screen has the workout now, so nothing is logged twice
    if (!loopDue(session, steps, layout, at)) return
    const c = session.clock, late = !!c && at - c.endsAt > LATE_MS
    if (c && !late) {
      if (prefs.beep) beep(1320, 400)
      buzz(250)
      if (prefs.voice && c.kind !== 'work') speak('Go')
    }
    change((s) => loopTick(s, steps, layout, at, draft.current))
  }, [now, session, steps, layout, prefs.beep, prefs.voice, change])

  // what happens when a clock reaches zero in tap mode
  const handled = useRef<number | undefined>(undefined)
  useEffect(() => {
    if (lockHeld() || running || !clock || paused || clock.pausedLeft !== undefined || secLeft > 0 || handled.current === clock.endsAt) return
    handled.current = clock.endsAt
    if (prefs.beep) beep(1320, 400)
    buzz(250)
    if (clock.kind === 'work') change((s) => finishTimedIfDone(s, steps, Date.now()))
    else {
      if (prefs.voice) speak('Go')
      change((s) => clearFinishedClock(s, Date.now()))
    }
  }, [clock, secLeft, paused, prefs, steps, change, running])

  // 3, 2, 1 beeps
  const lastBeep = useRef<string>('')
  useEffect(() => {
    if (lockHeld() || !clock || paused || !prefs.beep || clock.kind === 'work') return
    if (secLeft >= 1 && secLeft <= 3) {
      const key = `${clock.endsAt}-${secLeft}`
      if (lastBeep.current !== key) { lastBeep.current = key; beep(880, 120) }
    }
  }, [clock, secLeft, paused, prefs.beep])

  // voice: say what is next when a rest or move starts
  const spoken = useRef<string>('')
  const upcoming = left[0]
  const turnSay = turn ? sayTurn(session, turn) : undefined
  useEffect(() => {
    if (!clock || clock.kind === 'work' || !prefs.voice || (!upcoming && !turnSay)) return
    const key = `${clock.kind}-${clock.forStep ?? ''}-${doneCount}-${session.crew?.log.length ?? 0}` // plus and minus 15 seconds do not say it again
    if (spoken.current === key) return
    spoken.current = key
    const word = clock.kind === 'rest' ? 'Rest' : clock.kind === 'move' ? 'Move' : 'Get ready'
    if (turnSay) speak(`${word}. ${turnSay}`)
    else if (upcoming) speak(`${word}. Next, ${upcoming.name}${upcoming.of > 1 ? `, ${upcoming.circuit ? 'round' : 'set'} ${upcoming.round}` : ''}`)
  }, [clock, prefs.voice, upcoming, turnSay, doneCount, session.crew?.log.length])

  // a new personal best, the moment it happens
  const best = useMemo(() => justBeat(session, allSessions, typed), [session, allSessions, typed])
  const cheered = useRef<string | undefined>(best?.key)
  useEffect(() => {
    if (!best || cheered.current === best.key) return
    cheered.current = best.key
    buzz(400)
    if (prefs.voice) speak('New personal best!')
  }, [best, prefs.voice])

  const secToGo = useMemo(() => leftSeconds(session, layout, steps), [session, layout, steps])
  const stats = session.finishedAt ? sessionStats(session) : undefined
  const done = !!session.finishedAt || (!cur && !turn && rateIdx === undefined && !question)

  // ------------------------------------------------------------------ pieces
  const header = (
    <div className="border-b border-line bg-surface px-4 pb-3 pt-[max(0.75rem,env(safe-area-inset-top))]">
      <div className="flex items-center justify-between gap-2">
        <button onClick={onClose} aria-label="Exit gym mode" className="flex min-h-11 items-center gap-1 rounded-xl px-2 text-sm font-semibold text-muted"><Icon name="back" size={18} />Exit</button>
        {session.finishedAt ? <p className="text-sm tabular-nums text-muted">{doneCount} of {total} steps</p> : (
          <div className="flex gap-1.5">
            {!done && <button className={headBtn} onClick={() => onChange('end')}>End early</button>}
            <button className={headBtn} onClick={() => onChange('more')}>Add time</button>
          </div>
        )}
      </div>
      <ol className="mt-1 grid grid-cols-3 gap-1.5" aria-label="Workout parts">
        {(['warmup', 'workout', 'cooldown'] as Part[]).map((p) => {
          const here = (turn ? 'workout' : cur?.part ?? (done ? 'cooldown' : 'workout')) === p
          const remaining = steps.filter((x) => x.part === p).length
          const had = remaining > 0
          return (
            <li key={p} aria-current={here ? 'step' : undefined}
              className={cx('rounded-xl px-2 py-1.5 text-center text-[min(.75rem,3.8vw)] font-bold', here ? 'bg-accent text-accent-ink' : had ? 'bg-surface2 text-muted' : 'bg-surface2 text-muted opacity-40 line-through')}>
              {PART_LABEL[p]}
            </li>
          )
        })}
      </ol>
      <div className="mt-2"><ProgressBar value={doneCount} max={Math.max(1, total)} label="Workout progress" /></div>
      {!session.finishedAt && !done && <p className="mt-1.5 flex justify-between gap-2 text-xs tabular-nums text-muted"><span>{doneCount} of {total} steps</span><span>About {fmtMinutes(secToGo)} left</span></p>}
    </div>
  )

  // drawn on <body>, so no page animation or tab bar can sit over it or shift it
  const shell = (body: React.ReactNode, footer?: React.ReactNode) => createPortal(
    <div className="fixed inset-0 z-[100] safe-x flex flex-col overflow-y-auto bg-bg text-text" role="dialog" aria-modal="true" aria-label="Gym mode">
      {header}
      {!wake.held && !session.finishedAt && (
        <p className="bg-surface2 px-4 py-2 text-xs text-muted">
          {wake.supported ? 'Keeping your screen on is not allowed right now.' : 'Your phone cannot keep the screen on from here. Set Auto-Lock to a longer time in your phone settings.'}
        </p>
      )}
      {/* sideways or with very large text the bars take most of the height, so then the whole screen scrolls */}
      <div className="min-h-56 flex-1 space-y-4 overflow-y-auto px-4 py-4">{body}</div>
      {footer && <div className="border-t border-line bg-surface px-4 pb-[max(0.75rem,env(safe-area-inset-bottom))] pt-3">{footer}</div>}
    </div>,
    document.body,
  )

  // ------------------------------------------------------------------ finish screen
  if (done) {
    const s = stats ?? sessionStats(session)
    const records = bestsOf(session, allSessions, typed)
    const lifted = session.exercises.filter((e) => e.sets.length > 0)
    const newMax = lifted.filter((e) => e.max && isMain(getExercise(e.exId)) && (e.test?.left !== undefined || e.max.now > (e.max.was ?? 0) + 0.2))
    return shell(
      <>
        <div className="flex items-center gap-2 text-accent"><Icon name="trophy" size={26} /><h1 className="text-2xl font-extrabold">Workout complete</h1></div>
        {session.ended && <p className="text-muted">You stopped early today, and it still counts.</p>}
        <div className="grid grid-cols-3 gap-3 text-center">
          <div className="rounded-2xl bg-surface2 p-3"><p className="text-2xl font-extrabold tabular-nums">{s.sets}</p><p className="text-xs text-muted">Sets done</p></div>
          <div className="rounded-2xl bg-surface2 p-3"><p className="text-2xl font-extrabold tabular-nums">{s.minutes}</p><p className="text-xs text-muted">Minutes</p></div>
          <div className="rounded-2xl bg-surface2 p-3"><p className="text-2xl font-extrabold tabular-nums">{records.length}</p><p className="text-xs text-muted">Personal bests</p></div>
        </div>
        {records.length > 0 && (
          <div className="rounded-2xl border border-accent/60 bg-accent/10 p-3">
            <p className="font-bold text-accent">{records.length === 1 ? 'New personal best' : 'New personal bests'}</p>
            <ul className="mt-1 space-y-1 text-sm">{records.map((b) => <li key={b.exId}>{getExercise(b.exId).name}: <b>{liftText(b.exId, b.now, units)}</b>, before {liftText(b.exId, b.was, units)}</li>)}</ul>
          </div>
        )}
        {newMax.length > 0 && (
          <div className="rounded-2xl border border-accent/60 bg-accent/10 p-3">
            <p className="font-bold text-accent">{newMax.some((e) => e.max!.was && e.max!.now > e.max!.was + 0.2) ? 'New max' : 'Your max'}</p>
            {newMax.map((e) => <p key={e.exId} className="mt-1 text-sm">{getExercise(e.exId).name}: <b>{fmtMax(e.max!.now, units)}</b>{e.test?.reps === 1 ? '' : ', estimated from your sets'}{e.max!.was ? ` (was ${fmtMax(e.max!.was, units)})` : ''}</p>)}
          </div>
        )}
        <SoreCard sore={session.sore} onChange={(sore) => change((x) => ({ ...x, sore }))} />
        <div>
          <p className="mb-2 font-bold">Next time</p>
          <ul className="divide-y divide-line rounded-2xl border border-line bg-surface">
            {lifted.map((e) => {
              const ex = getExercise(e.exId)
              const t = targetAfter(e) ?? e.target
              return (
                <li key={e.exId} className="flex items-center justify-between gap-3 px-3 py-2.5 text-sm">
                  <span className="min-w-0 truncate font-semibold">{ex.name}</span>
                  <span className="shrink-0 tabular-nums text-muted">{t.reps}{repUnit(ex.id) === 'sec' ? ' sec' : ''} × {noLoadLabel(ex.equipment, t.kg) ?? fmtWeight(t.kg, units)}{t.offer && <span className="block text-right text-xs text-accent">{fmtWeight(t.offer.kg, units)} earned</span>}</span>
                </li>
              )
            })}
          </ul>
          <p className="mt-2 text-xs text-muted">Hit the top of the rep range on every set and rate it Easy or Ideal, and we offer you more weight next time. Eat your protein today.</p>
        </div>
        <FixWorkout session={session} />
      </>,
      session.finishedAt ? <Button size="lg" block onClick={onClose}>Back to my plan</Button> : <Button size="lg" block icon="check" onClick={onFinish}>Finish workout</Button>,
    )
  }

  // ------------------------------------------------------------------ they were away while the clock ran out
  if (session.away) return shell(
    <>
      <h1 className="text-3xl font-extrabold">Still going?</h1>
      <p className="text-lg text-muted">Your clock ran out while the app was closed, so we paused. Nothing was logged while you were away.</p>
      <Button size="lg" block className="min-h-16 text-xl" icon="bolt" onClick={() => { unlockAudio(); change((s) => backAgain(s, Date.now())) }}>Yes, keep going</Button>
      <Button size="lg" variant="secondary" block onClick={() => { onPrefs({ handsFree: false }); change((s) => stopLoop(s, Date.now())) }}>I'll tap Done myself</Button>
      {session.exercises.some((e) => e.sets.length > 0) && <Button variant="ghost" block onClick={() => { change((s) => stopLoop(s, Date.now())); onFinish() }}>No, finish my workout</Button>}
    </>,
  )

  const logged = <>{best && <BestCard key={best.key} best={best} units={units} />}<AutoLogged session={session} units={units} loadable={loadable} change={change} /></>
  const switchHands = (on: boolean) => { onPrefs({ handsFree: on }); if (!on) change((s) => stopLoop(s, Date.now())) }
  const partners = (
    <Partners session={session} onLeave={onLeave}
      onJoin={(name) => change((s) => joinCrew(s, layout, steps, name, partnerKgFor(name.trim()), undefined, me))} />
  )
  const startBtn = hands && !running && !paused
    ? <Button size="lg" block className="min-h-20 text-2xl" icon="bolt" onClick={() => { unlockAudio(); change((s) => startLoop(s, Date.now())) }}>Start</Button> : undefined

  // ------------------------------------------------------------------ strength test questions
  if (question) return shell(
    <>
      <TestPrompt exId={session.exercises[question.i].exId} ask={question.ask} onFelt={(r) => onFelt(question.i, r)} onLeft={(n) => onLeft(question.i, n)} />
      {logged}
      {resting && <GymClock kind={clock!.kind} sec={secLeft} total={clock!.total} paused={paused} />}
    </>,
  )

  // ------------------------------------------------------------------ rating
  if (rateIdx !== undefined) {
    const e = session.exercises[rateIdx]
    const ex = getExercise(e.exId)
    return shell(
      <>
        <h1 className="text-3xl font-extrabold">{ex.name}</h1>
        <p className="text-lg text-muted">All sets done. How did it feel?</p>
        {resting && <GymClock kind={clock!.kind} sec={secLeft} total={clock!.total} paused={paused} />}
        <div className="grid gap-3">
          {([['easy', 'Easy', 'Could do more'], ['ideal', 'Ideal', 'Just right'], ['hard', 'Hard', 'Near my limit']] as [Rating, string, string][]).map(([v, label, hint]) => (
            <button key={v} onClick={() => onRate(rateIdx, v)} className="min-h-16 rounded-2xl border border-line bg-surface px-4 text-left active:scale-[.99]">
              <span className="block text-xl font-bold">{label}</span><span className="text-sm text-muted">{hint}</span>
            </button>
          ))}
        </div>
        {logged}
        <Button variant="ghost" block onClick={() => change((s) => ({ ...s, ratingSkipped: [...(s.ratingSkipped ?? []), rateIdx] }))}>Skip rating</Button>
      </>,
    )
  }

  // ------------------------------------------------------------------ training together: everyone's role
  if (turn && crewOn(session)) return (
    <TeamStep session={session} turn={turn} units={units} loadable={loadable} clock={clock} secLeft={secLeft} paused={paused} running={running}
      startBtn={startBtn} logged={logged} hands={<HandsFree on={hands} onChange={switchHands} />} partners={partners} draft={draft} onDraft={onDraft}
      steps={steps} layout={layout} shell={shell} change={change} />
  )

  // ------------------------------------------------------------------ the current step
  const step = cur!
  return (
    <StepScreen
      key={stepKey(session, step)}
      step={step} session={session} steps={steps} layout={layout} units={units} loadable={loadable} resting={resting} timedRunning={timedRunning}
      secLeft={secLeft} clock={clock} paused={paused} nextUp={left.slice(1, 5)} shell={shell} change={change}
      onSwap={onSwap} onLack={onLack} swapOk={swapOk} onFinish={onFinish} allSessions={allSessions} typed={typed}
      running={running} startBtn={startBtn} logged={logged} hands={<HandsFree on={hands} onChange={switchHands} />} partners={partners} onDraft={onDraft}
      lockAsk={prefs.lockCard === undefined && lockKind() === 'ask' ? <LockAsk onPrefs={onPrefs} /> : undefined}
    />
  )
}

const headBtn = 'min-h-11 rounded-xl border border-line bg-surface2 px-3 text-sm font-semibold'
const footBtn = 'min-h-12 rounded-xl border border-line bg-surface2 font-semibold disabled:opacity-30'
type Shell = (body: React.ReactNode, footer?: React.ReactNode) => React.ReactNode
type Change = (f: (s: SessionLog) => SessionLog) => void
interface LoopBits { running: boolean; startBtn?: React.ReactNode; logged: React.ReactNode; hands: React.ReactNode; partners: React.ReactNode; lockAsk?: React.ReactNode; onDraft: (d: Draft | undefined) => void }

const BANNER = {
  work: { word: 'WORK', icon: 'bolt', cls: 'bg-accent text-accent-ink' },
} as const
function Banner({ kind, word, paused }: { kind: keyof typeof BANNER; word?: string; paused: boolean }) {
  const b = BANNER[kind]
  return <div role="status" className={cx('flex items-center justify-center gap-2 rounded-2xl py-3 text-lg font-extrabold tracking-[0.3em]', b.cls)}><Icon name={b.icon} size={22} />{word ?? b.word}{paused ? ' · PAUSED' : ''}</div>
}
function Plus15({ change }: { change: Change }) {
  const by = (n: number) => change((s) => (s.clock ? { ...s, clock: adjustClock(s.clock, n, Date.now()) } : s))
  return <div className="flex gap-3"><Button variant="secondary" block onClick={() => by(-15)}>−15 s</Button><Button variant="secondary" block onClick={() => by(15)}>+15 s</Button></div>
}
const pauseBtn = (paused: boolean, change: Change) => (
  <button aria-pressed={paused} className={cx('min-h-12 rounded-xl border font-semibold', paused ? 'border-accent bg-accent text-accent-ink' : 'border-line bg-surface2')}
    onClick={() => change((s) => (s.pausedAt ? resumeSession(s, Date.now()) : pauseSession(s, Date.now())))}>{paused ? 'Resume' : 'Pause'}</button>
)

function TeamStep({ session, turn, units, loadable, clock, secLeft, paused, running, startBtn, logged, hands, partners, draft, onDraft, steps, layout, shell, change }: LoopBits & {
  session: SessionLog; turn: Turn; units: Units; loadable: (id: string) => number[]; clock: SessionLog['clock']; secLeft: number; paused: boolean
  draft: React.RefObject<Draft | undefined>; steps: Step[]; layout: Layout; shell: Shell; change: Change
}) {
  const waiting = !!clock && clock.kind !== 'work'
  const end = (skipped: boolean) => { unlockAudio(); change((s) => finishTurn(s, layout, steps, turn, Date.now(), { skipped, mine: draft.current })) }
  // Back undoes the last turn, or the last cool-down step
  const last = steps.find((x) => x.id === session.hist?.at(-1)?.id)
  const back = () => change((s) => (s.crew?.turns?.length && last?.part !== 'cooldown' ? undoTurn(s) : gymBack(s, steps)))
  return shell(
    <>
      {clock ? <GymClock small kind={clock.kind} sec={secLeft} total={clock.total} paused={paused} /> : <Banner kind="work" word={startBtn ? 'READY?' : undefined} paused={paused} />}
      <TurnScreen key={`${turn.blockId}-${session.crew?.turns?.length ?? 0}-${turn.roles[0].kind}-${turn.roles[0].ex}`} session={session} turn={turn} units={units} loadable={loadable} onDraft={onDraft} change={change} />
      {clock && <Plus15 change={change} />}
      {logged}
      {partners}
      {hands}
    </>,
    <div className="space-y-2">
      {startBtn ?? (waiting
        ? <Button size="lg" block className="min-h-16 text-xl" onClick={() => change((s) => (running ? endClock(s, Date.now()) : { ...s, clock: undefined }))}>{clock?.kind === 'ready' ? 'Go now' : 'Skip rest'}</Button>
        : <Button size="lg" block className="min-h-16 text-xl" icon="check" onClick={() => end(false)}>Done, change roles</Button>)}
      <div className="grid grid-cols-4 gap-1.5 text-[min(.75rem,4vw)]">
        <button className={footBtn} onClick={back}>Back</button>
        <button className={footBtn} onClick={() => end(true)}>Skip</button>
        <button className={footBtn} onClick={() => change((s) => turnLater(s, layout, steps, turn.blockId))}>Do later</button>
        {pauseBtn(paused, change)}
      </div>
    </div>,
  )
}

function StepScreen({ step, session, steps, layout, units, loadable, resting, timedRunning, secLeft, clock, paused, nextUp, shell, change, onSwap, onLack, swapOk, onFinish, allSessions, typed, running, startBtn, logged, hands, partners, lockAsk, onDraft }: LoopBits & {
  step: Step; session: SessionLog; steps: Step[]; layout: Layout; units: Units; loadable: (id: string) => number[]; resting: boolean; timedRunning: boolean
  secLeft: number; clock: SessionLog['clock']; paused: boolean; nextUp: Step[]
  allSessions: Record<string, SessionLog>; typed: readonly TypedMax[]
  shell: Shell; change: Change; onSwap: (i: number) => void; onLack: (i: number) => void; swapOk: (i: number) => boolean; onFinish: () => void
}) {
  const log = step.ex !== undefined ? session.exercises[step.ex] : undefined
  const ex = log ? getExercise(log.exId) : undefined
  const plan = log ? log.plan[Math.min(log.sets.length, log.plan.length - 1)] : undefined
  const list = ex ? loadable(ex.id) : []
  const noLoad = ex ? noLoadLabel(ex.equipment, plan?.kg ?? 0) : undefined
  const { kg: startKg, reps: startReps } = stepStart(session, step, list)
  // the person's own note from their plan, and a weight left blank to be set now
  const planItem = layout.blocks.find((b) => b.id === step.blockId)?.items[step.item]
  const note = planItem && planItem.type !== 'light' ? planItem.extra?.note : undefined
  const speed = planItem && planItem.type !== 'light' ? [planItem.extra?.speed, planItem.extra?.incline && `${planItem.extra.incline} incline`].filter(Boolean).join(', ') : ''
  const hold = !!log && repUnit(log.exId) === 'sec'
  const bump = hold ? 5 : 1
  const ask = step.kind === 'set' && log?.ask && log.sets.length === 0 ? log.ask.reps : undefined
  const [kg, setKg] = useState(startKg)
  const [reps, setReps] = useState(startReps)
  useEffect(() => { onDraft({ id: step.id, reps, kg }); return () => onDraft(undefined) }, [step.id, reps, kg, onDraft])
  const up = nextAbove(list, kg), down = nextBelow(list, kg)
  const what = log && step.kind === 'set' ? setNote(log, log.sets.length) : undefined
  const effort = log && step.kind === 'set' && (!what || what.label === 'Top set' || what.label === 'Back-off set') ? effortText(log.exId, session.start?.spot) : undefined
  const past = useMemo(() => (log ? pastLifts(log.exId, session, allSessions, typed) : []), [log, session, allSessions, typed])
  const aim = log && step.kind === 'set' ? aimFor(log, kg, past, { easy: session.deload || !!session.trimmed, loaded: !noLoad }) : undefined
  const nextText = (s: Step) => `${s.name}${s.of > 1 ? ` · ${s.circuit ? 'round' : 'set'} ${s.round}` : ''}`

  const done = () => change((s) => (step.kind === 'timed' ? gymDone(s, steps, step, { reps: 1, kg: 0 }, Date.now()) : gymDone(s, steps, step, { reps, kg }, Date.now())))

  const body = (
    <>
      {!clock && <Banner kind="work" word={startBtn ? 'READY?' : step.kind === 'timed' ? 'HOLD' : undefined} paused={paused} />}

      {resting ? (
        <>
          <GymClock kind={clock!.kind} sec={secLeft} total={clock!.total} paused={paused} />
          <Plus15 change={change} />
          {logged}
          <p className="text-sm font-semibold uppercase tracking-widest text-muted">Next</p>
        </>
      ) : timedRunning && step.kind !== 'timed' ? <><GymClock kind="work" sec={secLeft} total={clock!.total} paused={paused} /><Plus15 change={change} /></> : null}

      <Tip ids={step.circuit ? ['gym', 'circuit'] : ['gym']} />
      <div>
        <p className="text-sm font-semibold uppercase tracking-widest text-accent">{PART_LABEL[step.part]}{step.circuit ? ' · rotation' : ''}</p>
        <h1 className="mt-1 text-4xl font-extrabold leading-tight [overflow-wrap:anywhere]">{step.name}</h1>
        {step.of > 1 && step.kind !== 'timed' && <p className="mt-1 text-xl font-bold tabular-nums">{step.circuit ? 'Round' : 'Set'} {step.round} of {step.of}</p>}
        {step.kind === 'light' && <p className="mt-1 text-sm text-muted">Light set. It does not count toward your workout.</p>}
      </div>

      {what && <p className="rounded-2xl border border-accent/60 bg-accent/10 p-3 text-base"><b>{what.label}.</b> {what.text}</p>}
      {effort && <p className="text-base font-semibold">{effort}</p>}

      {step.kind === 'timed' && (
        <>
          {!timedRunning && <p className="text-2xl font-bold tabular-nums">{mmss(step.seconds ?? 0)}</p>}
          {timedRunning && <GymClock kind="work" word="HOLD" sec={secLeft} total={clock!.total} paused={paused} />}
        </>
      )}

      {step.kind !== 'timed' && (
        <div className="space-y-3 rounded-3xl border border-line bg-surface p-4">
          <div className="flex flex-wrap items-center gap-2">
            <span className="min-w-16 text-sm text-muted">{hold ? 'Seconds' : 'Reps'}</span>
            <div className="flex min-w-0 flex-[1_1_11rem] items-center justify-between gap-2">
              <button aria-label={hold ? 'Fewer seconds' : 'Fewer reps'} className={stepBtn} onClick={() => setReps((r) => Math.max(1, r - bump))}><Icon name="minus" size={22} /></button>
              <span className="min-w-12 text-center text-4xl font-extrabold tabular-nums" aria-live="polite">{reps}</span>
              <button aria-label={hold ? 'More seconds' : 'More reps'} className={stepBtn} onClick={() => setReps((r) => Math.min(hold ? 600 : 100, r + bump))}><Icon name="plus" size={22} /></button>
            </div>
          </div>
          {noLoad ? (
            <p className="text-center text-lg font-semibold text-muted">{noLoad}</p>
          ) : (
            <div className="flex flex-wrap items-center gap-2">
              <span className="min-w-16 text-sm text-muted">Weight</span>
              <div className="flex min-w-0 flex-[1_1_11rem] items-center justify-between gap-2">
                <button aria-label="Lighter" className={stepBtn} disabled={down === undefined} onClick={() => down !== undefined && setKg(roundKg(down))}><Icon name="minus" size={22} /></button>
                <span className="min-w-12 text-center text-3xl font-extrabold tabular-nums" aria-live="polite">{showWeight(kg, units)}<span className="ml-1 inline-block whitespace-nowrap text-base font-semibold text-muted">{weightUnit(units)}</span></span>
                <button aria-label="Heavier" className={stepBtn} disabled={up === undefined} onClick={() => up !== undefined && setKg(roundKg(up))}><Icon name="plus" size={22} /></button>
              </div>
            </div>
          )}
          {ex?.equipment === 'barbell' && !noLoad && <PlateLine kg={kg} units={units} />}
        </div>
      )}

      {aim && log && <AimLine aim={aim} exId={log.exId} units={units} />}
      {ask !== undefined && <p role="note" className="rounded-2xl border border-accent/60 bg-accent/10 p-3 text-base font-semibold">Set your normal {ask}-rep weight now, then tap Done. Your plan left this one blank.</p>}
      {speed && <p className="text-lg font-semibold">{speed}</p>}
      {note && <p className="rounded-2xl bg-surface2 p-3 text-base"><span className="font-semibold">Your note: </span>{note}</p>}

      {(ex ? !!ex.demo : !!cardioClip(step.name)) ? <Demo ex={ex} name={step.name} clip={cardioClip(step.name)} video={cardioVideo(step.name)} cues={step.cues.slice(0, 2)} compact /> : step.cues.length > 0 && (
        <ul className="space-y-1 text-lg">
          {step.cues.slice(0, 2).map((c) => <li key={c} className="flex gap-2"><span aria-hidden className="text-accent">•</span><span>{c}</span></li>)}
        </ul>
      )}

      {nextUp.length > 0 && (
        <div>
          <p className="text-sm font-semibold uppercase tracking-widest text-muted">After this</p>
          <ol className="mt-1 space-y-1 text-base text-muted">{nextUp.slice(0, 4).map((s) => <li key={s.id} className="truncate">{nextText(s)}</li>)}</ol>
        </div>
      )}
      {!resting && logged}
      {lockAsk}
      {hands}
      {partners}
    </>
  )

  const primary = resting
    ? <Button size="lg" block className="min-h-16 text-xl" onClick={() => change((s) => (running ? endClock(s, Date.now()) : { ...s, clock: undefined }))}>{clock!.kind === 'ready' ? 'Go now' : 'Skip rest'}</Button>
    : step.kind === 'timed' && !timedRunning
      ? <Button size="lg" block className="min-h-16 text-xl" icon="bolt" onClick={() => { unlockAudio(); change((s) => startTimed(s, step, Date.now())) }}>Start timer</Button>
      : <Button size="lg" block className="min-h-16 text-xl" icon="check" onClick={() => { unlockAudio(); done() }}>{step.kind === 'timed' ? 'Done early' : 'Done'}</Button>

  const canSwap = step.kind === 'set' && step.ex !== undefined && (log?.sets.length ?? 0) === 0 && swapOk(step.ex)

  const lackAt = step.kind === 'set' && step.ex !== undefined && (log?.sets.length ?? 0) === 0 && needsGear(session.exercises[step.ex].exId) ? step.ex : undefined
  // the clock waits while they look for something else
  const lack = (i: number) => { if (clock && !paused) change((s) => pauseSession(s, Date.now())); onLack(i) }

  const footer = (
    <div className="space-y-2">
      {startBtn ?? primary}
      {lackAt !== undefined && <Button variant="secondary" size="sm" block onClick={() => lack(lackAt)}>I don't have it</Button>}
      {step.part === 'warmup' && <Button variant="secondary" block onClick={() => change((s) => skipWarmup(s, steps))}>Skip to main workout</Button>}
      {mainDone(session, steps) && <Button variant="secondary" block onClick={onFinish}>Finish now</Button>}
      {session.ended && step.part === 'cooldown' && <Button variant="ghost" size="sm" block onClick={() => change(keepGoing)}>Go back to my exercises</Button>}
      <div className="grid grid-cols-5 gap-1.5 text-[min(.75rem,4vw)]">
        <button className={footBtn} onClick={() => change((s) => gymBack(s, steps))}>Back</button>
        <button className={footBtn} onClick={() => change((s) => gymSkip(s, step))}>Skip</button>
        <button className={footBtn} onClick={() => change((s) => gymLater(s, steps, step))}>Do later</button>
        <button className={footBtn} disabled={!canSwap || step.ex === undefined} onClick={() => step.ex !== undefined && onSwap(step.ex)}>Swap</button>
        {pauseBtn(paused, change)}
      </div>
    </div>
  )
  return shell(body, footer)
}
