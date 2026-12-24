import { countText, isMain } from '../data/mainlifts'
import { askOf, type TryAnswer } from '../lib/strength'
import MaxWhy from './MaxWhy'
import { useState } from 'react'
import { getExercise, repUnit } from '../data/exercises'
import Demo from './Demo'
import { nextAbove, nextBelow, platesPerSide, barKg, nearest, noLoadLabel } from '../lib/loading'
import { aimFor, bestToday, type Lift } from '../lib/best'
import { AimLine, BestCard } from './Best'
import { isExerciseDone, nextSet, type ExerciseLog } from '../lib/session'
import type { Rating } from '../lib/progress'
import type { Equipment, Level, Units } from '../lib/types'
import { fmtWeight, readWeight, showPlate, showWeight, weightUnit } from '../lib/units'
import { Badge, Button, Card, Why, cx } from './ui'
import Icon from './Icon'
import TestPrompt from './TestPrompt'
import { setNote } from '../lib/coach'
import { effortText, type SpotAnswer } from '../lib/spot'
import type { MaxEst } from '../lib/strength'

interface Props {
  log: ExerciseLog
  units: Units
  level: Level
  loadable: number[]
  platesKg: number[]
  locked: boolean
  onLog: (reps: number, kg: number) => void
  onUndo: () => void
  onRate: (r: Rating) => void
  onFelt?: (r: Rating) => void
  onLeft?: (n: number | TryAnswer) => void
  spot?: SpotAnswer
  max?: MaxEst
  /** every set of this exercise before today */
  past: Lift[]
  /** a deload week, or a workout made shorter for a bad day */
  easyDay: boolean
  onSwap?: () => void
  /** "I don't have it": the equipment turned out to be missing */
  onLack?: () => void
  /** The exercise to do next: shown open. Others are collapsed to one line. */
  active?: boolean
  index?: number
  /** the person's own note from their plan. Stays on this phone. */
  note?: string
  /** the plan's weight is for equipment they have not ticked: ask once */
  onGear?: (yes: boolean) => void
}

const RATINGS: { v: Rating; label: string; hint: string }[] = [
  { v: 'easy', label: 'Easy', hint: 'Could do more' },
  { v: 'ideal', label: 'Ideal', hint: 'Just right' },
  { v: 'hard', label: 'Hard', hint: 'Near my limit' },
]
const round = (n: number) => Math.round(n * 100) / 100
const step = 'flex size-[min(3.5rem,72px)] shrink-0 items-center justify-center rounded-2xl border border-line bg-surface2 text-2xl font-bold transition active:scale-95 disabled:opacity-30'

function SetEntry({ startKg, startReps, loadable, units, onLog, locked, label, unit = 'reps' }: { startKg: number; startReps: number; loadable: number[]; units: Units; onLog: (r: number, k: number) => void; locked: boolean; label: string; unit?: 'reps' | 'sec' }) {
  const hold = unit === 'sec'
  const bump = hold ? 5 : 1
  const [kg, setKg] = useState(startKg)
  const [reps, setReps] = useState(startReps)
  const [text, setText] = useState(String(showWeight(startKg, units)))
  const setW = (w: number) => { setKg(w); setText(String(showWeight(w, units))) }
  const up = nextAbove(loadable, kg), down = nextBelow(loadable, kg)
  const commit = () => {
    const v = Number(text.replace(',', '.'))
    if (!Number.isFinite(v) || v < 0) return setText(String(showWeight(kg, units)))
    setW(round(nearest(loadable, readWeight(v, units))))
  }
  return (
    <div className="rounded-3xl border border-accent/60 bg-accent/5 p-3">
      <p className="text-sm font-semibold text-accent">{label}</p>
      <div className="mt-3 flex flex-wrap items-center gap-x-2 gap-y-3">
        <span className="w-16 text-sm text-muted">Weight</span>
        <div className="flex min-w-0 flex-[1_1_11rem] items-center justify-between gap-2">
          <button aria-label="Lighter" className={step} disabled={down === undefined || locked} onClick={() => down !== undefined && setW(down)}><Icon name="minus" size={22} /></button>
          <label className="flex min-w-0 flex-1 items-baseline justify-center gap-1">
            <input inputMode="decimal" aria-label={`Weight in ${weightUnit(units)}`} value={text} disabled={locked} onChange={(e) => setText(e.target.value)} onBlur={commit}
              className="min-h-14 w-full min-w-0 rounded-2xl border border-line bg-surface2 text-center text-2xl font-extrabold tabular-nums outline-none focus:border-accent" />
            <span className="text-sm text-muted">{weightUnit(units)}</span>
          </label>
          <button aria-label="Heavier" className={step} disabled={up === undefined || locked} onClick={() => up !== undefined && setW(up)}><Icon name="plus" size={22} /></button>
        </div>
        <span className="w-16 text-sm text-muted">{hold ? 'Seconds' : 'Reps'}</span>
        <div className="flex min-w-0 flex-[1_1_11rem] items-center justify-between gap-2">
          <button aria-label={hold ? 'Fewer seconds' : 'Fewer reps'} className={step} disabled={reps <= 1 || locked} onClick={() => setReps(Math.max(1, reps - bump))}><Icon name="minus" size={22} /></button>
          <span className="flex-1 text-center text-3xl font-extrabold tabular-nums">{reps}</span>
          <button aria-label={hold ? 'More seconds' : 'More reps'} className={step} disabled={reps >= (hold ? 600 : 50) || locked} onClick={() => setReps(Math.min(hold ? 600 : 50, reps + bump))}><Icon name="plus" size={22} /></button>
        </div>
      </div>
      <Button size="lg" block className="mt-4" disabled={locked} onClick={() => { commit(); onLog(reps, kg) }}>Log set</Button>
    </div>
  )
}

export default function ExerciseCard({ log, units, level, loadable, platesKg, locked, onLog, onUndo, onRate, onSwap, onLack, active = false, index = 0, note, onGear, onFelt, onLeft, spot, max, past, easyDay }: Props) {
  const [openState, setOpen] = useState<boolean | undefined>(undefined)
  const ex = getExercise(log.exId)
  const done = isExerciseDone(log)
  const cur = log.sets.length
  const ask = log.test && !locked ? (log.test.felt === undefined && cur === log.test.at ? 'felt' as const : log.test.left === undefined && cur > log.test.at ? askOf(log.test) : undefined) : undefined
  const count = countText(ex, units)
  const effort = effortText(log.exId, spot)
  const eq: Equipment = ex.equipment
  const advanced = log.plan.some((s) => s.kind === 'top')
  const bar = barKg(units)
  const first = log.plan[0]
  const per = eq === 'barbell' ? platesPerSide(first.kg, platesKg, bar) : null
  const unit = weightUnit(units)
  const open = openState ?? (active || !!ask || (done && !log.rating))
  const ru = repUnit(log.exId)
  const aim = locked ? undefined : aimFor(log, nextSet(log)?.kg ?? first.kg, past, { easy: easyDay, loaded: !noLoadLabel(eq, first.kg) })
  const best = bestToday(log, past)
  const summary = `${log.plan.length} sets · ${first.reps} ${ru} ${noLoadLabel(eq, first.kg) ?? `@ ${fmtWeight(first.kg, units)}`}`

  return (
    <Card className={cx(active && 'border-accent/50')}>
      <button onClick={() => setOpen(!open)} aria-expanded={open} className="-m-1 flex w-[calc(100%+0.5rem)] items-center gap-3 p-1 text-left">
        <span className={cx('flex size-9 shrink-0 items-center justify-center rounded-full text-sm font-bold', done ? 'bg-accent text-accent-ink' : 'bg-surface2 text-muted')}>{done ? <Icon name="check" size={18} strokeWidth={3} /> : index + 1}</span>
        <span className="min-w-0 flex-1">
          <span className="block truncate text-lg font-bold leading-tight">{ex.name}</span>
          <span className="block truncate text-xs text-muted">{open ? `${ex.primary.join(', ')}${ex.secondary.length ? ` · also ${ex.secondary.join(', ')}` : ''}` : done ? `${log.sets.length} sets done${log.rating ? ` · ${log.rating}` : ''}` : summary}</span>
        </span>
        <Icon name={open ? 'up' : 'down'} size={18} className="text-muted" />
      </button>
      {!open && done && !log.rating && <p className="mt-2"><Badge tone="accent">Rate it</Badge></p>}
      {open && <>
      <div className="mt-1 flex flex-wrap items-center justify-end gap-2">
        {log.swappedFrom ? <p className="mr-auto text-xs text-muted">Swapped from {getExercise(log.swappedFrom).name}</p> : null}
        {onLack && cur === 0 && !locked && <Button variant="secondary" size="sm" onClick={onLack} aria-label={`I don't have what ${ex.name} needs`}>I don't have it</Button>}
        {onSwap && cur === 0 && !locked && <Button variant="secondary" size="sm" icon="swap" onClick={onSwap} aria-label={ex.primary[0] ? `Swap ${ex.name} for another ${ex.primary[0]} exercise` : `Swap ${ex.name} for your other option`}>Swap</Button>}
      </div>

      <Demo ex={ex} className="mt-3" />

      <p className="mt-3 font-semibold text-accent">
        {log.plan.length} sets × {log.range[0] === log.range[1] ? log.range[0] : `${log.target.reps}`} {ru}{' '}
        {noLoadLabel(eq, first.kg) ?? `@ ${fmtWeight(first.kg, units)}`}
        <span className="font-normal text-muted"> (range {log.range[0]}-{log.range[1]})</span>
      </p>
      {advanced && <p className="text-sm text-muted">Heavy top set (leave 1 rep in reserve), then lighter back-off sets at {fmtWeight(log.plan[1]?.kg ?? first.kg, units)} (2 in reserve).</p>}
      {per && <p className="text-sm text-muted">Load: {fmtWeight(bar, units)} bar{per.length ? ` + each side ${per.map((p) => showPlate(p, units)).join(' + ')} ${unit}` : ''}.</p>}
      {log.ask && log.sets.length === 0 && <p role="note" className="mt-2 rounded-2xl border border-accent/60 bg-accent/10 p-3 text-sm font-semibold">Your plan says to use your normal {log.ask.reps}-rep weight. We left it blank: set the weight you would normally lift for {log.ask.reps} reps, then log the set.</p>}
      {log.need && onGear && log.sets.length === 0 && (
        <div role="group" aria-label="Equipment question" className="mt-2 rounded-2xl border border-accent/60 bg-accent/10 p-3 text-sm">
          <p className="font-semibold">Do you have a {fmtWeight(log.need.kg, units)} {log.need.eq === 'kettlebells' ? 'kettlebell' : 'dumbbell'}?</p>
          <p className="mt-1 text-muted">Your plan uses it, so we kept that weight. Yes adds it to your equipment.</p>
          <div className="mt-2 flex gap-2"><Button size="sm" onClick={() => onGear(true)}>Yes, I have one</Button><Button size="sm" variant="secondary" onClick={() => onGear(false)}>No</Button></div>
        </div>
      )}
      {effort && !log.test && <p className="mt-2 text-sm font-semibold">{effort}</p>}
      {log.base && <p className="text-sm text-muted">About 5% lighter because you train alone today. Your saved weight stays {fmtWeight(log.base.kg, units)}.</p>}
      {isMain(ex) && max?.kg !== undefined && <MaxWhy max={max} kg={log.target.kg} reps={log.target.reps} testing={!!log.test} units={units} />}
      {count && <p className="mt-1 text-sm text-muted">{count}</p>}
      {note && <p className="mt-2 rounded-2xl bg-surface2 p-3 text-sm"><span className="font-semibold">Your note: </span>{note}</p>}
      <Why>
        {log.source === 'plan'
          ? `This comes from your own plan: ${log.plan.length} sets of ${log.range[0] === log.range[1] ? log.range[0] : `${log.range[0]} to ${log.range[1]}`} {ru}, with the weight you wrote rounded to what you own. Once you rate it Easy, Ideal or Hard, the usual progression takes over: reps first, then weight.`
          : log.first
          ? `First time with this exercise, so this is an estimate: about ${Math.round(ex.startPct * 100)}% of your body weight for your level, rounded to what you own. Change it if it is too heavy or light. Your ratings tune it from here.`
          : `Your target from last time: ${ex.big ? 'big lift' : 'accessory'}, reps first, then weight when every set hits ${log.range[1]} reps.`}
        {' '}Rep range {log.range[0]}-{log.range[1]}: {ex.power ? 'few reps, so every one is fast' : ex.few ? 'few reps, because every one is very hard' : ex.big ? 'heavier big lifts' : 'lighter accessory work'}.{!isMain(ex) && !noLoadLabel(eq, first.kg) ? ' No max on this one: use the most weight you can do for these reps with clean form.' : ''}
      </Why>

      <details className="mt-1" open={level === 'new'}>
        <summary className="flex min-h-11 cursor-pointer items-center gap-1 text-sm font-medium text-accent"><Icon name="info" size={16} />How to do it</summary>
        <ol className="list-decimal space-y-1 pl-5 text-sm text-muted">{ex.steps.map((s) => <li key={s}>{s}</li>)}</ol>
      </details>

      <ul className="mt-2 space-y-1">
        {log.plan.map((p, i) => {
          const s = log.sets[i]
          if (s) return <li key={i} className="flex min-h-9 items-center gap-2 text-sm text-accent"><Icon name="check" size={16} strokeWidth={3} />Set {i + 1}: {s.reps}{ru === 'sec' ? ' sec' : ''} × {noLoadLabel(eq, s.kg) ?? fmtWeight(s.kg, units)}</li>
          if (i === cur && !locked && ask) return null
          const go = nextSet(log) ?? p
          if (i === cur && !locked) return (
            <li key={i}>
              {aim && <div className="mb-2"><AimLine aim={aim} exId={log.exId} units={units} /></div>}
              {setNote(log, i) && <p className="mb-2 text-sm">{setNote(log, i)!.text}</p>}
              <SetEntry key={`${log.exId}-${i}-${go.kg}`} label={`Set ${i + 1} of ${log.plan.length}${setNote(log, i) ? ` (${setNote(log, i)!.label.toLowerCase()})` : ''}`}
                startKg={go.kg} startReps={p.reps} loadable={loadable} units={units} locked={locked} onLog={onLog} unit={ru} />
            </li>
          )
          return <li key={i} className="flex min-h-9 items-center text-sm text-muted">Set {i + 1}: {p.reps}{ru === 'sec' ? ' sec' : ''} × {noLoadLabel(eq, p.kg) ?? fmtWeight(p.kg, units)}</li>
        })}
      </ul>

      {cur > 0 && !locked && <Button variant="ghost" size="sm" icon="undo" className="mt-1" onClick={onUndo}>Undo last set</Button>}

      {best && <BestCard best={best} units={units} exId={log.exId} quiet />}

      {ask && onFelt && onLeft && <TestPrompt small exId={log.exId} ask={ask} onFelt={onFelt} onLeft={onLeft} />}

      {done && !log.test && (
        <div className="mt-3">
          <p className="text-sm font-semibold">How did that feel?</p>
          <div className="mt-2 grid grid-cols-[repeat(auto-fit,minmax(4.9rem,1fr))] gap-2" role="group" aria-label={`Rate ${ex.name}`}>
            {RATINGS.map((r) => (
              <button key={r.v} aria-pressed={log.rating === r.v} onClick={() => onRate(r.v)}
                className={`flex min-h-16 flex-col items-center justify-center rounded-2xl border px-1 font-semibold transition active:scale-[.97] ${log.rating === r.v ? 'border-accent bg-accent/15 text-accent' : 'border-line bg-surface2'}`}>
                {r.label}<span className="text-xs font-normal text-muted">{r.hint}</span>
              </button>
            ))}
          </div>
        </div>
      )}
      </>}
      {log.next && log.why && (
        <p role="status" className="mt-3 rounded-2xl bg-surface2 p-3 text-sm">
          <b>Next time: {log.next.reps} {ru} @ {noLoadLabel(eq, log.next.kg) ?? fmtWeight(log.next.kg, units)}.</b>{log.next.offer ? ` You earned ${fmtWeight(log.next.offer.kg, units)}.` : ''}
          <span className="mt-1 block text-muted">{log.why}</span>
        </p>
      )}
    </Card>
  )
}
