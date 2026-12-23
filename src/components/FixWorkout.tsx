import { useState } from 'react'
import { getExercise, repUnit } from '../data/exercises'
import { nextAbove, nextBelow, noLoadLabel } from '../lib/loading'
import type { SessionLog } from '../lib/session'
import { fmtWeight, readWeight, showWeight, weightUnit } from '../lib/units'
import { keyOf } from '../lib/another'
import { useBook } from '../lib/useBook'
import { useStore } from '../store'
import ExerciseSearch from './ExerciseSearch'
import { Button, Why } from './ui'
import Icon from './Icon'

const btn = 'flex size-11 shrink-0 items-center justify-center rounded-xl border border-line bg-surface2 disabled:opacity-30'

/** A number to type over. It is saved when they leave the box, and anything that is not a number is put back. */
function Num({ value, label, unit, decimal, onSave }: { value: number; label: string; unit: string; decimal?: boolean; onSave: (n: number) => void }) {
  const [text, setText] = useState<string>()
  const done = () => { const n = Number((text ?? '').replace(',', '.')); if (text?.trim() && Number.isFinite(n) && n >= (decimal ? 0 : 1) && n !== value) onSave(n); setText(undefined) }
  return (
    <span className="text-center"><input inputMode={decimal ? 'decimal' : 'numeric'} aria-label={label} value={text ?? String(value)} onFocus={(e) => e.target.select()} onChange={(e) => setText(e.target.value.slice(0, 6))} onBlur={done} onKeyDown={(e) => { if (e.key === 'Enter') e.currentTarget.blur() }}
      className="min-h-11 w-14 rounded-xl border border-line bg-bg text-center text-base font-bold tabular-nums outline-none focus:border-accent" /><span aria-hidden className="block text-xs text-muted">{unit}</span></span>
  )
}

/** "Change what I did": fix exercises, sets, reps and weight after a workout. The plan itself is never changed. */
export default function FixWorkout({ session, start }: { session: SessionLog; /** open from the start, on its own page */ start?: boolean }) {
  const units = useStore((s) => s.units), book = useBook(keyOf(session))
  const [open, setOpen] = useState(!!start), [other, setOther] = useState<number>()
  if (!open) return <Button variant="secondary" block icon="edit" onClick={() => setOpen(true)}>Change what I did</Button>
  const used = session.exercises.map((e) => e.exId)
  return (
    <section aria-label="Change what I did" className="rounded-3xl border border-line bg-surface p-4">
      <div className="flex items-center justify-between"><h2 className="text-lg font-bold">Change what I did</h2>{!start && <Button size="sm" onClick={() => setOpen(false)}>Done</Button>}</div>
      {session.exercises.map((e, i) => {
        const ex = getExercise(e.exId), list = book.loadable(e.exId), hold = repUnit(e.exId) === 'sec', step = hold ? 5 : 1
        const p = e.plan[0], added = e.more !== undefined && e.more >= e.plan.length
        return (
          <div key={`${i}-${e.exId}`} role="group" aria-label={ex.name} className="mt-4 border-t border-line pt-4">
            <p className="font-semibold">{ex.name}</p>
            {added ? <p className="text-xs text-muted">Not in the plan. You added it.</p> : p && <p className="text-xs text-muted">Planned: {e.plan.length} × {p.reps}{hold ? ' sec' : ''}{p.kg ? ` at ${fmtWeight(p.kg, units)}` : ''}</p>}
            {!e.sets.length && <p className="mt-1 text-sm">Not done.</p>}
            {e.sets.map((x, k) => {
              const up = nextAbove(list, x.kg), down = nextBelow(list, x.kg), n = `${ex.name} set ${k + 1}`
              return (
                <div key={k} className="mt-2 flex flex-wrap items-center gap-x-3 gap-y-1 rounded-2xl bg-surface2 p-2">
                  <span className="flex w-full items-center justify-between text-sm font-semibold">Set {k + 1}<button className="flex size-11 items-center justify-center text-muted" aria-label={`Remove ${n}`} onClick={() => book.fix(i, { remove: k })}><Icon name="x" size={16} /></button></span>
                  <span className="flex items-start gap-1">
                    <button className={btn} aria-label={`${n}: fewer`} disabled={x.reps <= step} onClick={() => book.fix(i, { set: k, reps: x.reps - step })}><Icon name="minus" size={16} /></button>
                    <Num value={x.reps} label={`${n}: ${hold ? 'seconds' : 'reps'}`} unit={hold ? 'sec' : 'reps'} onSave={(v) => book.fix(i, { set: k, reps: v })} />
                    <button className={btn} aria-label={`${n}: more`} onClick={() => book.fix(i, { set: k, reps: x.reps + step })}><Icon name="plus" size={16} /></button>
                  </span>
                  {noLoadLabel(ex.equipment, x.kg) && !list.length ? null : <span className="flex items-start gap-1">
                    <button className={btn} aria-label={`${n}: lighter`} disabled={down === undefined} onClick={() => down !== undefined && book.fix(i, { set: k, kg: down })}><Icon name="minus" size={16} /></button>
                    <Num decimal value={showWeight(x.kg, units)} label={`${n}: weight`} unit={weightUnit(units)} onSave={(v) => book.fix(i, { set: k, kg: Math.round(readWeight(v, units) * 1000) / 1000 })} />
                    <button className={btn} aria-label={`${n}: heavier`} disabled={up === undefined} onClick={() => up !== undefined && book.fix(i, { set: k, kg: up })}><Icon name="plus" size={16} /></button>
                  </span>}
                </div>
              )
            })}
            <div className="mt-1 flex flex-wrap gap-x-2">
              <Button size="sm" variant="ghost" icon="plus" onClick={() => book.fix(i, { add: true })}>Add a set</Button>
              <Button size="sm" variant="ghost" icon="swap" aria-expanded={other === i} onClick={() => setOther(other === i ? undefined : i)}>It was another exercise</Button>
              {e.sets.length > 0 && <Button size="sm" variant="ghost" icon="x" onClick={() => book.clear(i)}>I did not do this</Button>}
            </div>
            {other === i && <ExerciseSearch used={used} label={`What was it, instead of ${ex.name}?`} onPick={(id) => { book.swap(i, id); setOther(undefined) }} />}
          </div>
        )
      })}
      <div className="mt-4 border-t border-line pt-4"><p className="mb-2 font-semibold">Forgot an exercise?</p><ExerciseSearch used={used} label="Search an exercise to add" onPick={book.add} /></div>
      <Why>What you really did sets your next targets and records. The planned numbers stay saved next to it.</Why>
    </section>
  )
}
