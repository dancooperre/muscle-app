import { useEffect, useMemo, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import { getExercise, repUnit } from '../data/exercises'
import type { Layout, Part } from '../lib/blocks'
import {
  adjustClock, buildSteps, clearFinishedClock, clockLeftSec, finishTimedIfDone, gymBack, gymDone, gymLater, gymSkip,
  mainDone, newRecords, pauseSession, pending, pendingRating, resumeSession, skipWarmup, startTimed, stepKey, stepStart, type Step,
} from '../lib/gym'
import { nextAbove, nextBelow, noLoadLabel } from '../lib/loading'
import type { Rating } from '../lib/progress'
import type { Prefs } from '../lib/prefs'
import { sessionStats, type SessionLog } from '../lib/session'
import { targetAfter, type SetFix } from '../lib/fix'
import FixWorkout from './FixWorkout'
import TestPrompt from './TestPrompt'
import { testQuestion } from '../lib/strength'
import { setNote } from '../lib/coach'
import { effortText } from '../lib/spot'
import type { Level, Units } from '../lib/types'
import { fmtMax, fmtWeight, showWeight, weightUnit } from '../lib/units'
import { beep, buzz, speak, unlockAudio } from '../lib/audio'
import { useWakeLock } from '../lib/useWakeLock'
import { Button, ProgressBar, cx } from './ui'
import Icon from './Icon'

const PART_LABEL: Record<Part, string> = { warmup: 'Warm-up', workout: 'Workout', cooldown: 'Cool-down' }
const mmss = (sec: number) => `${Math.floor(sec / 60)}:${String(sec % 60).padStart(2, '0')}`
const roundKg = (n: number) => Math.round(n * 100) / 100
const stepBtn = 'flex size-14 shrink-0 items-center justify-center rounded-2xl border border-line bg-surface2 text-2xl font-bold transition active:scale-95 disabled:opacity-30'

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
  /** false when there is no other exercise to swap to */
  canSwap: (i: number) => boolean
  onClose: () => void
  onFinish: () => void
  onFix: (i: number, f: SetFix) => void
  onFelt: (i: number, r: Rating) => void
  onLeft: (i: number, n: number) => void
  level: Level
}

export default function GymMode({ session, layout, units, prefs, loadable, allSessions, change, onRate, onSwap, canSwap: swapOk, onClose, onFinish, onFix, onFelt, onLeft, level }: Props) {
  const steps = useMemo(() => buildSteps(layout, session), [layout, session])
  const left = useMemo(() => pending(session, steps), [session, steps])
  const cur = left[0]
  const question = session.finishedAt ? undefined : testQuestion(session)
  const rateIdx = pendingRating(session, layout)
  const paused = !!session.pausedAt
  const [now, setNow] = useState(() => Date.now())
  const wake = useWakeLock(!session.finishedAt)

  // the clock is worked out from a saved end time, so a locked phone or a reload never loses it
  useEffect(() => {
    const t = setInterval(() => setNow(Date.now()), 250)
    const onVis = () => setNow(Date.now())
    document.addEventListener('visibilitychange', onVis)
    return () => { clearInterval(t); document.removeEventListener('visibilitychange', onVis) }
  }, [])

  const clock = session.clock
  const secLeft = clockLeftSec(clock, now)
  const resting = !!clock && clock.kind !== 'work'
  const timedRunning = !!clock && clock.kind === 'work'

  // what happens when a clock reaches zero
  const handled = useRef<number | undefined>(undefined)
  useEffect(() => {
    if (!clock || paused || clock.pausedLeft !== undefined || secLeft > 0 || handled.current === clock.endsAt) return
    handled.current = clock.endsAt
    if (prefs.beep) beep(1320, 400)
    buzz(250)
    if (clock.kind === 'work') change((s) => finishTimedIfDone(s, steps, Date.now()))
    else {
      if (prefs.voice) speak('Go')
      change((s) => clearFinishedClock(s, Date.now()))
    }
  }, [clock, secLeft, paused, prefs, steps, change])

  // 3, 2, 1 beeps
  const lastBeep = useRef<string>('')
  useEffect(() => {
    if (!clock || paused || !prefs.beep || clock.kind === 'work') return
    if (secLeft >= 1 && secLeft <= 3) {
      const key = `${clock.endsAt}-${secLeft}`
      if (lastBeep.current !== key) { lastBeep.current = key; beep(880, 120) }
    }
  }, [clock, secLeft, paused, prefs.beep])

  // voice: say what is next when a rest or move starts
  const spoken = useRef<string>('')
  const upcoming = left[0]
  useEffect(() => {
    if (!clock || clock.kind === 'work' || !prefs.voice || !upcoming) return
    const key = `${clock.endsAt}`
    if (spoken.current === key) return
    spoken.current = key
    speak(`${clock.kind === 'rest' ? 'Rest' : 'Move'}. Next, ${upcoming.name}${upcoming.of > 1 ? `, ${upcoming.circuit ? 'round' : 'set'} ${upcoming.round}` : ''}`)
  }, [clock, prefs.voice, upcoming])

  const stats = session.finishedAt ? sessionStats(session) : undefined
  const done = !!session.finishedAt || (!cur && rateIdx === undefined && !question)
  const total = steps.length
  const doneCount = total - left.length

  // ------------------------------------------------------------------ pieces
  const header = (
    <div className="border-b border-line bg-surface px-4 pb-3 pt-[max(0.75rem,env(safe-area-inset-top))]">
      <div className="flex items-center justify-between gap-2">
        <button onClick={onClose} aria-label="Leave gym mode" className="flex min-h-11 items-center gap-1 rounded-xl px-2 text-sm font-semibold text-muted"><Icon name="back" size={18} />Exit</button>
        <p className="text-sm tabular-nums text-muted">{doneCount} of {total} steps</p>
      </div>
      <ol className="mt-1 grid grid-cols-3 gap-1.5" aria-label="Workout parts">
        {(['warmup', 'workout', 'cooldown'] as Part[]).map((p) => {
          const here = (cur?.part ?? (done ? 'cooldown' : 'workout')) === p
          const remaining = steps.filter((x) => x.part === p).length
          const had = remaining > 0
          return (
            <li key={p} aria-current={here ? 'step' : undefined}
              className={cx('rounded-xl px-2 py-1.5 text-center text-xs font-bold', here ? 'bg-accent text-accent-ink' : had ? 'bg-surface2 text-muted' : 'bg-surface2 text-muted opacity-40 line-through')}>
              {PART_LABEL[p]}
            </li>
          )
        })}
      </ol>
      <div className="mt-2"><ProgressBar value={doneCount} max={Math.max(1, total)} label="Workout progress" /></div>
    </div>
  )

  // drawn on <body>, so no page animation or tab bar can sit over it or shift it
  const shell = (body: React.ReactNode, footer?: React.ReactNode) => createPortal(
    <div className="fixed inset-0 z-[100] flex flex-col bg-bg text-text" role="dialog" aria-modal="true" aria-label="Gym mode">
      {header}
      {!wake.held && !session.finishedAt && (
        <p className="bg-surface2 px-4 py-2 text-xs text-muted">
          {wake.supported ? 'Keeping your screen on is not allowed right now.' : 'Your phone cannot keep the screen on from here. Set Auto-Lock to a longer time in your phone settings.'}
        </p>
      )}
      <div className="flex-1 space-y-4 overflow-y-auto px-4 py-4">{body}</div>
      {footer && <div className="border-t border-line bg-surface px-4 pb-[max(0.75rem,env(safe-area-inset-bottom))] pt-3">{footer}</div>}
    </div>,
    document.body,
  )

  // ------------------------------------------------------------------ finish screen
  if (done) {
    const s = stats ?? sessionStats(session)
    const records = newRecords(session, allSessions)
    const lifted = session.exercises.filter((e) => e.sets.length > 0)
    return shell(
      <>
        <div className="flex items-center gap-2 text-accent"><Icon name="trophy" size={26} /><h1 className="text-2xl font-extrabold">Workout complete</h1></div>
        <div className="grid grid-cols-3 gap-3 text-center">
          <div className="rounded-2xl bg-surface2 p-3"><p className="text-2xl font-extrabold tabular-nums">{s.sets}</p><p className="text-xs text-muted">Sets done</p></div>
          <div className="rounded-2xl bg-surface2 p-3"><p className="text-2xl font-extrabold tabular-nums">{s.minutes}</p><p className="text-xs text-muted">Minutes</p></div>
          <div className="rounded-2xl bg-surface2 p-3"><p className="text-2xl font-extrabold tabular-nums">{records.length}</p><p className="text-xs text-muted">New records</p></div>
        </div>
        {records.length > 0 && (
          <div className="rounded-2xl border border-accent/60 bg-accent/10 p-3">
            <p className="font-bold text-accent">New records</p>
            <p className="mt-1 text-sm">{records.map((id) => getExercise(id).name).join(', ')}</p>
          </div>
        )}
        {level !== 'new' && lifted.some((e) => e.max && e.max.now > (e.max.was ?? 0) + 0.2) && (
          <div className="rounded-2xl border border-accent/60 bg-accent/10 p-3">
            <p className="font-bold text-accent">{lifted.some((e) => e.max?.was && e.max.now > e.max.was + 0.2) ? 'New record: estimated max' : 'Your estimated max'}</p>
            {lifted.filter((e) => e.max && e.max.now > (e.max.was ?? 0) + 0.2).map((e) => <p key={e.exId} className="mt-1 text-sm">{getExercise(e.exId).name}: <b>{fmtMax(e.max!.now, units)}</b>{e.max!.was ? ` (was ${fmtMax(e.max!.was, units)})` : ''}</p>)}
          </div>
        )}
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
        <FixWorkout session={session} units={units} loadable={loadable} onFix={onFix} />
      </>,
      session.finishedAt ? <Button size="lg" block onClick={onClose}>Back to my plan</Button> : <Button size="lg" block icon="check" onClick={onFinish}>Finish workout</Button>,
    )
  }

  // ------------------------------------------------------------------ strength test questions
  if (question) return shell(
    <>
      <TestPrompt exId={session.exercises[question.i].exId} ask={question.ask} onFelt={(r) => onFelt(question.i, r)} onLeft={(n) => onLeft(question.i, n)} />
      {resting && <ClockStrip kind={clock!.kind} sec={secLeft} total={clock!.total} paused={paused} />}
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
        {resting && <ClockStrip kind={clock!.kind} sec={secLeft} total={clock!.total} paused={paused} />}
        <div className="grid gap-3">
          {([['easy', 'Easy', 'Could do more'], ['ideal', 'Ideal', 'Just right'], ['hard', 'Hard', 'Near my limit']] as [Rating, string, string][]).map(([v, label, hint]) => (
            <button key={v} onClick={() => onRate(rateIdx, v)} className="min-h-16 rounded-2xl border border-line bg-surface px-4 text-left active:scale-[.99]">
              <span className="block text-xl font-bold">{label}</span><span className="text-sm text-muted">{hint}</span>
            </button>
          ))}
        </div>
        <Button variant="ghost" block onClick={() => change((s) => ({ ...s, ratingSkipped: [...(s.ratingSkipped ?? []), rateIdx] }))}>Skip rating</Button>
      </>,
    )
  }

  // ------------------------------------------------------------------ the current step
  const step = cur!
  return (
    <StepScreen
      key={stepKey(session, step)}
      step={step} session={session} steps={steps} layout={layout} units={units} loadable={loadable} resting={resting} timedRunning={timedRunning}
      secLeft={secLeft} clock={clock} paused={paused} nextUp={left.slice(1, 5)} shell={shell} change={change}
      onSwap={onSwap} swapOk={swapOk} onFinish={onFinish}
    />
  )
}

function ClockStrip({ kind, sec, total, paused }: { kind: 'rest' | 'move' | 'work'; sec: number; total: number; paused: boolean }) {
  const word = kind === 'rest' ? 'REST' : kind === 'move' ? 'MOVE' : 'GO'
  return (
    <div role="timer" aria-live="off" className="rounded-3xl border-2 border-dashed border-text/40 bg-surface2 p-4 text-center">
      <p className="flex items-center justify-center gap-2 text-sm font-extrabold tracking-[0.3em]"><Icon name="clock" size={18} />{word}{paused ? ' · PAUSED' : ''}</p>
      <p className="text-7xl font-extrabold tabular-nums">{mmss(sec)}</p>
      <div className="mt-2"><ProgressBar value={Math.max(0, total - sec)} max={Math.max(1, total)} label="Clock progress" /></div>
    </div>
  )
}

function StepScreen({ step, session, steps, layout, units, loadable, resting, timedRunning, secLeft, clock, paused, nextUp, shell, change, onSwap, swapOk, onFinish }: {
  step: Step; session: SessionLog; steps: Step[]; layout: Layout; units: Units; loadable: (id: string) => number[]; resting: boolean; timedRunning: boolean
  secLeft: number; clock: SessionLog['clock']; paused: boolean; nextUp: Step[]
  shell: (body: React.ReactNode, footer?: React.ReactNode) => React.ReactNode
  change: (f: (s: SessionLog) => SessionLog) => void; onSwap: (i: number) => void; swapOk: (i: number) => boolean; onFinish: () => void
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
  const up = nextAbove(list, kg), down = nextBelow(list, kg)
  const what = log && step.kind === 'set' ? setNote(log, log.sets.length) : undefined
  const effort = log && step.kind === 'set' && (!what || what.label === 'Top set' || what.label === 'Back-off set') ? effortText(log.exId, session.start?.spot) : undefined
  const nextText = (s: Step) => `${s.name}${s.of > 1 ? ` · ${s.circuit ? 'round' : 'set'} ${s.round}` : ''}`

  const phase: 'rest' | 'move' | 'work' = resting ? clock!.kind as 'rest' | 'move' : 'work'
  const banner = phase === 'rest' ? { word: 'REST', icon: 'clock' as const, cls: 'border-2 border-dashed border-text/40 bg-surface2 text-text' }
    : phase === 'move' ? { word: 'MOVE', icon: 'swap' as const, cls: 'border-2 border-accent bg-surface2 text-accent' }
    : { word: step.kind === 'timed' ? 'HOLD' : 'WORK', icon: 'bolt' as const, cls: 'bg-accent text-accent-ink' }

  const done = () => change((s) => (step.kind === 'timed' ? gymDone(s, steps, step, { reps: 1, kg: 0 }, Date.now()) : gymDone(s, steps, step, { reps, kg }, Date.now())))

  const body = (
    <>
      <div role="status" className={cx('flex items-center justify-center gap-2 rounded-2xl py-3 text-lg font-extrabold tracking-[0.3em]', banner.cls)}>
        <Icon name={banner.icon} size={22} />{banner.word}{paused ? ' · PAUSED' : ''}
      </div>

      {resting ? (
        <>
          <ClockStrip kind={clock!.kind} sec={secLeft} total={clock!.total} paused={paused} />
          <div className="flex gap-3">
            <Button variant="secondary" block onClick={() => change((s) => (s.clock ? { ...s, clock: adjustClock(s.clock, -15, Date.now()) } : s))}>−15 s</Button>
            <Button variant="secondary" block onClick={() => change((s) => (s.clock ? { ...s, clock: adjustClock(s.clock, 15, Date.now()) } : s))}>+15 s</Button>
          </div>
          <p className="text-sm font-semibold uppercase tracking-widest text-muted">Next</p>
        </>
      ) : null}

      <div>
        <p className="text-sm font-semibold uppercase tracking-widest text-accent">{PART_LABEL[step.part]}{step.circuit ? ' · circuit' : ''}</p>
        <h1 className="mt-1 text-4xl font-extrabold leading-tight [overflow-wrap:anywhere]">{step.name}</h1>
        {step.of > 1 && step.kind !== 'timed' && <p className="mt-1 text-xl font-bold tabular-nums">{step.circuit ? 'Round' : 'Set'} {step.round} of {step.of}</p>}
        {step.kind === 'light' && <p className="mt-1 text-sm text-muted">Light set. It does not count toward your workout.</p>}
      </div>

      {what && <p className="rounded-2xl border border-accent/60 bg-accent/10 p-3 text-base"><b>{what.label}.</b> {what.text}</p>}
      {effort && <p className="text-base font-semibold">{effort}</p>}

      {step.kind === 'timed' && (
        <>
          <p className="text-2xl font-bold tabular-nums">{timedRunning ? mmss(secLeft) : mmss(step.seconds ?? 0)}</p>
          {timedRunning && <ClockStrip kind="work" sec={secLeft} total={clock!.total} paused={paused} />}
        </>
      )}

      {step.kind !== 'timed' && (
        <div className="space-y-3 rounded-3xl border border-line bg-surface p-4">
          <div className="flex items-center justify-between gap-2">
            <span className="w-16 text-sm text-muted">{hold ? 'Seconds' : 'Reps'}</span>
            <button aria-label={hold ? 'Fewer seconds' : 'Fewer reps'} className={stepBtn} onClick={() => setReps((r) => Math.max(1, r - bump))}><Icon name="minus" size={22} /></button>
            <span className="min-w-12 text-center text-4xl font-extrabold tabular-nums" aria-live="polite">{reps}</span>
            <button aria-label={hold ? 'More seconds' : 'More reps'} className={stepBtn} onClick={() => setReps((r) => Math.min(hold ? 600 : 100, r + bump))}><Icon name="plus" size={22} /></button>
          </div>
          {noLoad ? (
            <p className="text-center text-lg font-semibold text-muted">{noLoad}</p>
          ) : (
            <div className="flex items-center justify-between gap-2">
              <span className="w-16 text-sm text-muted">Weight</span>
              <button aria-label="Lighter" className={stepBtn} disabled={down === undefined} onClick={() => down !== undefined && setKg(roundKg(down))}><Icon name="minus" size={22} /></button>
              <span className="min-w-12 text-center text-3xl font-extrabold tabular-nums" aria-live="polite">{showWeight(kg, units)}<span className="ml-1 text-base font-semibold text-muted">{weightUnit(units)}</span></span>
              <button aria-label="Heavier" className={stepBtn} disabled={up === undefined} onClick={() => up !== undefined && setKg(roundKg(up))}><Icon name="plus" size={22} /></button>
            </div>
          )}
        </div>
      )}

      {ask !== undefined && <p role="note" className="rounded-2xl border border-accent/60 bg-accent/10 p-3 text-base font-semibold">Set your normal {ask}-rep weight now, then tap Done. Your plan left this one blank.</p>}
      {speed && <p className="text-lg font-semibold">{speed}</p>}
      {note && <p className="rounded-2xl bg-surface2 p-3 text-base"><span className="font-semibold">Your note: </span>{note}</p>}

      {step.cues.length > 0 && (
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
    </>
  )

  const primary = resting
    ? <Button size="lg" block className="min-h-16 text-xl" onClick={() => change((s) => ({ ...s, clock: undefined }))}>Skip rest</Button>
    : step.kind === 'timed' && !timedRunning
      ? <Button size="lg" block className="min-h-16 text-xl" icon="bolt" onClick={() => { unlockAudio(); change((s) => startTimed(s, step, Date.now())) }}>Start timer</Button>
      : <Button size="lg" block className="min-h-16 text-xl" icon="check" onClick={() => { unlockAudio(); done() }}>{step.kind === 'timed' ? 'Done early' : 'Done'}</Button>

  const canSwap = step.kind === 'set' && step.ex !== undefined && (log?.sets.length ?? 0) === 0 && swapOk(step.ex)

  const footer = (
    <div className="space-y-2">
      {primary}
      {step.part === 'warmup' && <Button variant="secondary" block onClick={() => change((s) => skipWarmup(s, steps))}>Skip to main workout</Button>}
      {mainDone(session, steps) && <Button variant="secondary" block onClick={onFinish}>Finish now</Button>}
      <div className="grid grid-cols-5 gap-1.5 text-xs">
        <button className="min-h-12 rounded-xl border border-line bg-surface2 font-semibold" onClick={() => change((s) => gymBack(s, steps))}>Back</button>
        <button className="min-h-12 rounded-xl border border-line bg-surface2 font-semibold" onClick={() => change((s) => gymSkip(s, step))}>Skip</button>
        <button className="min-h-12 rounded-xl border border-line bg-surface2 font-semibold" onClick={() => change((s) => gymLater(s, steps, step))}>Do later</button>
        <button className="min-h-12 rounded-xl border border-line bg-surface2 font-semibold disabled:opacity-30" disabled={!canSwap || step.ex === undefined} onClick={() => step.ex !== undefined && onSwap(step.ex)}>Swap</button>
        <button aria-pressed={paused} className={cx('min-h-12 rounded-xl border font-semibold', paused ? 'border-accent bg-accent text-accent-ink' : 'border-line bg-surface2')}
          onClick={() => change((s) => (s.pausedAt ? resumeSession(s, Date.now()) : pauseSession(s, Date.now())))}>{paused ? 'Resume' : 'Pause'}</button>
      </div>
    </div>
  )
  return shell(body, footer)
}
