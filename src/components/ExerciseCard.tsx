import { useState } from 'react'
import { getExercise } from '../data/exercises'
import { nextAbove, nextBelow, platesPerSide, barKg, nearest } from '../lib/loading'
import { isExerciseDone, type ExerciseLog } from '../lib/session'
import type { Rating } from '../lib/progress'
import type { Equipment, Level, Units } from '../lib/types'
import { fmtWeight, readWeight, showPlate, showWeight, weightUnit } from '../lib/units'
import { Card, Why, btnGhost, btnPrimary } from './ui'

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
  onSwap?: () => void
}

const RATINGS: { v: Rating; label: string; hint: string }[] = [
  { v: 'easy', label: 'Easy', hint: 'Could do more' },
  { v: 'ideal', label: 'Ideal', hint: 'Just right' },
  { v: 'hard', label: 'Hard', hint: 'Near my limit' },
]
const round = (n: number) => Math.round(n * 100) / 100
const step = 'flex size-12 items-center justify-center rounded-xl border border-line text-xl active:bg-card disabled:opacity-30'

function SetEntry({ startKg, startReps, loadable, units, onLog, locked, label }: { startKg: number; startReps: number; loadable: number[]; units: Units; onLog: (r: number, k: number) => void; locked: boolean; label: string }) {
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
    <div className="mt-2 rounded-xl border border-accent/60 p-3">
      <p className="text-sm font-semibold">{label}</p>
      <div className="mt-2 flex items-center justify-between gap-2">
        <span className="w-14 text-sm text-muted">Weight</span>
        <button aria-label="Lighter" className={step} disabled={down === undefined || locked} onClick={() => down !== undefined && setW(down)}>−</button>
        <label className="flex items-center gap-1">
          <input inputMode="decimal" aria-label={`Weight in ${weightUnit(units)}`} value={text} disabled={locked} onChange={(e) => setText(e.target.value)} onBlur={commit} className="min-h-12 w-20 rounded-xl border border-line bg-card text-center text-xl font-bold" />
          <span className="text-sm text-muted">{weightUnit(units)}</span>
        </label>
        <button aria-label="Heavier" className={step} disabled={up === undefined || locked} onClick={() => up !== undefined && setW(up)}>+</button>
      </div>
      <div className="mt-2 flex items-center justify-between gap-2">
        <span className="w-14 text-sm text-muted">Reps</span>
        <button aria-label="Fewer reps" className={step} disabled={reps <= 1 || locked} onClick={() => setReps(reps - 1)}>−</button>
        <span className="w-28 text-center text-xl font-bold tabular-nums">{reps}</span>
        <button aria-label="More reps" className={step} disabled={reps >= 50 || locked} onClick={() => setReps(reps + 1)}>+</button>
      </div>
      <button className={`${btnPrimary} mt-3`} disabled={locked} onClick={() => { commit(); onLog(reps, kg) }}>Log set</button>
    </div>
  )
}

export default function ExerciseCard({ log, units, level, loadable, platesKg, locked, onLog, onUndo, onRate, onSwap }: Props) {
  const ex = getExercise(log.exId)
  const done = isExerciseDone(log)
  const cur = log.sets.length
  const eq: Equipment = ex.equipment
  const advanced = log.plan.some((s) => s.kind === 'top')
  const bar = barKg(units)
  const first = log.plan[0]
  const per = eq === 'barbell' ? platesPerSide(first.kg, platesKg, bar) : null
  const unit = weightUnit(units)

  return (
    <Card>
      <div className="flex items-start justify-between gap-3">
        <div>
          <h3 className="text-lg font-bold">{ex.name}</h3>
          <p className="text-xs text-muted">{ex.primary.join(', ')}{ex.secondary.length ? ` · also ${ex.secondary.join(', ')}` : ''}</p>
          {log.swappedFrom && <p className="text-xs text-muted">Swapped from {getExercise(log.swappedFrom).name}</p>}
        </div>
        {onSwap && cur === 0 && !locked && <button className={btnGhost} onClick={onSwap} aria-label={`Swap ${ex.name} for another ${ex.primary[0]} exercise`}>Swap</button>}
      </div>

      <p className="mt-2 font-semibold text-accent">
        {log.plan.length} sets × {log.range[0] === log.range[1] ? log.range[0] : `${log.target.reps}`} reps{' '}
        {eq === 'bodyweight' && first.kg === 0 ? 'bodyweight' : `@ ${fmtWeight(first.kg, units)}`}
        <span className="font-normal text-muted"> (range {log.range[0]}-{log.range[1]})</span>
      </p>
      {advanced && <p className="text-sm text-muted">Heavy top set (leave 1 rep in reserve), then lighter back-off sets at {fmtWeight(log.plan[1]?.kg ?? first.kg, units)} (2 in reserve).</p>}
      {per && <p className="text-sm text-muted">Load: {fmtWeight(bar, units)} bar{per.length ? ` + each side ${per.map((p) => showPlate(p, units)).join(' + ')} ${unit}` : ''}.</p>}
      <Why>
        {log.first
          ? `First time with this exercise, so this is an estimate: about ${Math.round(ex.startPct * 100)}% of your body weight for your level, rounded to what you own. Change it if it is too heavy or light. Your ratings tune it from here.`
          : `Your target from last time: ${ex.big ? 'big lift' : 'accessory'}, reps first, then weight when every set hits ${log.range[1]} reps.`}
        {' '}Rep range {log.range[0]}-{log.range[1]}: {ex.big ? 'heavier big lifts' : 'lighter accessory work'}.
      </Why>

      <details className="mt-1" open={level === 'new'}>
        <summary className="min-h-11 cursor-pointer py-3 text-sm font-medium text-accent">How to do it</summary>
        <ol className="list-decimal space-y-1 pl-5 text-sm text-muted">{ex.steps.map((s) => <li key={s}>{s}</li>)}</ol>
        <ul className="mt-2 list-disc space-y-1 pl-5 text-sm">{ex.tips.map((s) => <li key={s}>{s}</li>)}</ul>
      </details>

      <ul className="mt-2 space-y-1">
        {log.plan.map((p, i) => {
          const s = log.sets[i]
          if (s) return <li key={i} className="flex min-h-9 items-center text-sm text-accent">✓ Set {i + 1}: {s.reps} × {eq === 'bodyweight' && s.kg === 0 ? 'bodyweight' : fmtWeight(s.kg, units)}</li>
          if (i === cur && !locked) return (
            <li key={i}>
              <SetEntry key={`${log.exId}-${i}`} label={`Set ${i + 1} of ${log.plan.length}${p.kind === 'top' ? ' (top set)' : p.kind === 'back' ? ' (back-off)' : ''}`}
                startKg={p.kg} startReps={p.reps} loadable={loadable} units={units} locked={locked} onLog={onLog} />
            </li>
          )
          return <li key={i} className="flex min-h-9 items-center text-sm text-muted">Set {i + 1}: {p.reps} × {eq === 'bodyweight' && p.kg === 0 ? 'bodyweight' : fmtWeight(p.kg, units)}</li>
        })}
      </ul>

      {cur > 0 && !locked && <button className={`${btnGhost} mt-2`} onClick={onUndo}>Undo last set</button>}

      {done && (
        <div className="mt-3">
          <p className="text-sm font-semibold">How did that feel?</p>
          <div className="mt-2 grid grid-cols-3 gap-2" role="group" aria-label={`Rate ${ex.name}`}>
            {RATINGS.map((r) => (
              <button key={r.v} aria-pressed={log.rating === r.v} onClick={() => onRate(r.v)}
                className={`flex min-h-14 flex-col items-center justify-center rounded-xl border px-1 font-medium ${log.rating === r.v ? 'border-accent bg-accent/15 text-accent' : 'border-line'}`}>
                {r.label}<span className="text-xs font-normal text-muted">{r.hint}</span>
              </button>
            ))}
          </div>
          {log.next && log.why && (
            <p role="status" className="mt-3 rounded-xl border border-line p-3 text-sm">
              <b>Next time: {log.next.reps} reps @ {eq === 'bodyweight' && log.next.kg === 0 ? 'bodyweight' : fmtWeight(log.next.kg, units)}.</b>
              <span className="mt-1 block text-muted">{log.why}</span>
            </p>
          )}
        </div>
      )}
    </Card>
  )
}
