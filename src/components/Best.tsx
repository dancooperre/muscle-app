import { getExercise, repUnit } from '../data/exercises'
import type { Aim, Lift, NewBest } from '../lib/best'
import { noLoadLabel } from '../lib/loading'
import type { Units } from '../lib/types'
import { fmtWeight } from '../lib/units'
import Confetti from './Confetti'
import Icon from './Icon'

const many = (exId: string, n: number) => (repUnit(exId) === 'sec' ? `${n} seconds` : `${n} ${n === 1 ? 'rep' : 'reps'}`)
/** "135 lb × 8", or only the reps for a move with body weight. */
export const liftText = (exId: string, l: Lift, units: Units): string => (noLoadLabel(getExercise(exId).equipment, l.kg) ? many(exId, l.reps) : `${fmtWeight(l.kg, units)} × ${l.reps}`)

/** They just did more than ever before. */
export function BestCard({ best, units, exId, quiet = false }: { best: NewBest & { exId?: string }; units: Units; exId?: string; quiet?: boolean }) {
  const id = exId ?? best.exId!
  return (
    <div role="status" className="rise relative mt-2 overflow-hidden rounded-3xl border border-accent bg-accent/15 p-4">
      {!quiet && <Confetti pieces={30} />}
      <p className="flex items-center gap-2 text-lg font-extrabold text-accent"><Icon name="trophy" size={22} />New personal best!</p>
      <p className="mt-1 text-2xl font-extrabold tabular-nums">{liftText(id, best.now, units)}</p>
      <p className="text-sm text-muted">{getExercise(id).name}. Your best before was {liftText(id, best.was, units)}.</p>
    </div>
  )
}

/** One line before a set: what there is to beat, or how to pick a starting weight. */
export function AimLine({ aim, exId, units }: { aim: Aim; exId: string; units: Units }) {
  const reps = (n: number) => many(exId, n)
  return (
    <p className="flex gap-2 rounded-2xl bg-surface2 p-3 text-base">
      <Icon name={aim.kind === 'first' ? 'info' : 'trophy'} size={20} className="mt-0.5 shrink-0 text-accent" />
      <span>
        {aim.kind === 'first' && <><b>You set the start.</b> Pick a weight you could lift about {aim.reps + 2} times, then stop at {aim.reps}. From here you only build up.</>}
        {aim.kind === 'heavier' && <><b>This is your heaviest yet.</b> Your best so far is {liftText(exId, aim.was, units)}. Take your time and keep every rep clean.</>}
        {aim.kind === 'reps' && <><b>To beat: {liftText(exId, aim.was, units)}.</b> {reps(aim.next)} would be a new personal best. Go for it if it stays clean.</>}
        {aim.kind === 'top' && <><b>You can do {reps(aim.reps)} with this.</b> Do it on every set, and we offer you a heavier weight.</>}
      </span>
    </p>
  )
}
