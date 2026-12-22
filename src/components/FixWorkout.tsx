import { useState } from 'react'
import { getExercise, repUnit } from '../data/exercises'
import type { SetFix } from '../lib/fix'
import { nextAbove, nextBelow, noLoadLabel } from '../lib/loading'
import type { SessionLog } from '../lib/session'
import type { Units } from '../lib/types'
import { fmtWeight, showWeight, weightUnit } from '../lib/units'
import { Button, Why } from './ui'
import Icon from './Icon'

const btn = 'flex size-11 shrink-0 items-center justify-center rounded-xl border border-line bg-surface2 disabled:opacity-30'

/** "Change what I did": fix sets, reps and weight after a workout. The plan itself is never changed. */
export default function FixWorkout({ session, units, loadable, onFix }: { session: SessionLog; units: Units; loadable: (id: string) => number[]; onFix: (i: number, f: SetFix) => void }) {
  const [open, setOpen] = useState(false)
  if (!open) return <Button variant="secondary" block icon="edit" onClick={() => setOpen(true)}>Change what I did</Button>
  return (
    <section aria-label="Change what I did" className="rounded-3xl border border-line bg-surface p-4">
      <div className="flex items-center justify-between"><h2 className="text-lg font-bold">Change what I did</h2><Button size="sm" onClick={() => setOpen(false)}>Done</Button></div>
      {session.exercises.map((e, i) => {
        const ex = getExercise(e.exId), list = loadable(e.exId), hold = repUnit(e.exId) === 'sec', step = hold ? 5 : 1
        const p = e.plan[0]
        return (
          <div key={`${i}-${e.exId}`} className="mt-4">
            <p className="font-semibold">{ex.name}</p>
            {p && <p className="text-xs text-muted">Planned: {e.plan.length} × {p.reps}{hold ? ' sec' : ''}{p.kg ? ` at ${fmtWeight(p.kg, units)}` : ''}</p>}
            {e.sets.map((x, k) => {
              const up = nextAbove(list, x.kg), down = nextBelow(list, x.kg), n = `${ex.name} set ${k + 1}`
              return (
                <div key={k} className="mt-2 flex flex-wrap items-center gap-x-3 gap-y-1 rounded-2xl bg-surface2 p-2">
                  <span className="flex w-full items-center justify-between text-sm font-semibold">Set {k + 1}<button className="flex size-11 items-center justify-center text-muted" aria-label={`Remove ${n}`} onClick={() => onFix(i, { remove: k })}><Icon name="x" size={16} /></button></span>
                  <span className="flex items-center gap-1">
                    <button className={btn} aria-label={`${n}: fewer`} disabled={x.reps <= step} onClick={() => onFix(i, { set: k, reps: x.reps - step })}><Icon name="minus" size={16} /></button>
                    <span className="min-w-12 text-center font-bold tabular-nums">{x.reps}<span className="block text-xs font-normal text-muted">{hold ? 'sec' : 'reps'}</span></span>
                    <button className={btn} aria-label={`${n}: more`} onClick={() => onFix(i, { set: k, reps: x.reps + step })}><Icon name="plus" size={16} /></button>
                  </span>
                  <span className="flex items-center gap-1">
                    <button className={btn} aria-label={`${n}: lighter`} disabled={down === undefined} onClick={() => down !== undefined && onFix(i, { set: k, kg: down })}><Icon name="minus" size={16} /></button>
                    <span className="min-w-12 text-center font-bold tabular-nums">{noLoadLabel(ex.equipment, x.kg) ? '–' : showWeight(x.kg, units)}<span className="block text-xs font-normal text-muted">{weightUnit(units)}</span></span>
                    <button className={btn} aria-label={`${n}: heavier`} disabled={up === undefined} onClick={() => up !== undefined && onFix(i, { set: k, kg: up })}><Icon name="plus" size={16} /></button>
                  </span>
                </div>
              )
            })}
            <Button size="sm" variant="ghost" icon="plus" onClick={() => onFix(i, { add: true })}>Add a set</Button>
          </div>
        )
      })}
      <Why>What you really did sets your next targets and records. The planned numbers stay saved next to it.</Why>
    </section>
  )
}
