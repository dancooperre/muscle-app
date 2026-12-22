import { useState } from 'react'
import { getExercise, repUnit } from '../data/exercises'
import { nextAbove, nextBelow, noLoadLabel } from '../lib/loading'
import { confirmSet, lastAuto } from '../lib/loop'
import type { SessionLog } from '../lib/session'
import type { Units } from '../lib/types'
import { fmtWeight, showWeight, weightUnit } from '../lib/units'
import { Button } from './ui'
import Icon from './Icon'

const small = 'flex size-[min(2.75rem,60px)] shrink-0 items-center justify-center rounded-xl border border-line bg-surface2 active:scale-95 disabled:opacity-30'
/** A number with a minus on the left and a plus on the right. */
export function Stepper({ label, name, text, onDown, onUp }: { label: string; name: string; text: string; onDown?: () => void; onUp?: () => void }) {
  return (
    <div className="flex flex-wrap items-center justify-end gap-2" role="group" aria-label={`${name} ${label}`}>
      <span className="flex-1 text-sm text-muted">{label}</span>
      <button className={small} aria-label={`${name}: less ${label}`} disabled={!onDown} onClick={onDown}><Icon name="minus" size={18} /></button>
      <span className="min-w-16 text-center text-xl font-extrabold tabular-nums" aria-live="polite">{text}</span>
      <button className={small} aria-label={`${name}: more ${label}`} disabled={!onUp} onClick={onUp}><Icon name="plus" size={18} /></button>
    </div>
  )
}

type Change = (f: (s: SessionLog) => SessionLog) => void
/** "Logged 10 × 135 lb. Fix": what the timer wrote down, until the person confirms or changes it. */
export function AutoLogged({ session, units, loadable, change }: { session: SessionLog; units: Units; loadable: (id: string) => number[]; change: Change }) {
  const a = lastAuto(session)
  return a ? <AutoSet key={`${a.i}-${a.k}`} a={a} session={session} units={units} loadable={loadable} change={change} /> : null
}
function AutoSet({ a, session, units, loadable, change }: { a: NonNullable<ReturnType<typeof lastAuto>>; session: SessionLog; units: Units; loadable: (id: string) => number[]; change: Change }) {
  const [edit, setEdit] = useState<{ reps: number; kg: number } | undefined>()
  const ex = getExercise(session.exercises[a.i].exId), hold = repUnit(ex.id) === 'sec', step = hold ? 5 : 1
  const none = noLoadLabel(ex.equipment, a.set.kg)
  const save = (v: { reps?: number; kg?: number }) => { change((s) => confirmSet(s, a.i, a.k, v)); setEdit(undefined) }
  if (!edit) return (
    <div className="flex flex-wrap items-center gap-2 rounded-2xl border border-line bg-surface p-3" role="status">
      <p className="min-w-0 flex-1 text-base font-semibold">Logged {a.set.reps}{hold ? ' sec' : ''}{none ? '' : ` × ${fmtWeight(a.set.kg, units)}`}<span className="block truncate text-sm font-normal text-muted">{ex.name}, by the timer</span></p>
      <Button size="sm" variant="secondary" onClick={() => setEdit({ reps: a.set.reps, kg: a.set.kg })}>Fix</Button>
      <Button size="sm" variant="ghost" className="px-2!" onClick={() => save({})}>It's right</Button>
    </div>
  )
  const list = loadable(ex.id), up = nextAbove(list, edit.kg), down = nextBelow(list, edit.kg)
  return (
    <div className="space-y-2 rounded-2xl border border-accent/60 bg-surface p-3">
      <p className="font-semibold">What did you do? {ex.name}</p>
      <Stepper name={ex.name} label={hold ? 'seconds' : 'reps'} text={String(edit.reps)} onDown={edit.reps > step ? () => setEdit({ ...edit, reps: edit.reps - step }) : undefined} onUp={edit.reps < 600 ? () => setEdit({ ...edit, reps: edit.reps + step }) : undefined} />
      {!none && <Stepper name={ex.name} label={weightUnit(units)} text={String(showWeight(edit.kg, units))} onDown={down !== undefined ? () => setEdit({ ...edit, kg: down }) : undefined} onUp={up !== undefined ? () => setEdit({ ...edit, kg: up }) : undefined} />}
      <Button block size="sm" onClick={() => save(edit)}>Save</Button>
    </div>
  )
}

/** One switch: the timer runs the workout, or they tap Done themselves. */
export function HandsFree({ on, onChange }: { on: boolean; onChange: (on: boolean) => void }) {
  return (
    <label className="flex min-h-11 items-center justify-between gap-3 rounded-2xl border border-line bg-surface px-3 py-2">
      <span><span className="block text-base font-semibold">Hands-free</span><span className="block text-sm text-muted">{on ? 'The timer runs your workout and logs each set.' : 'You tap Done after every set.'}</span></span>
      <input type="checkbox" role="switch" className="size-6 shrink-0 accent-[var(--color-accent)]" checked={on} onChange={(e) => onChange(e.target.checked)} />
    </label>
  )
}
