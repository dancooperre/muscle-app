import Tip from './Tip'
import { useEffect, useState } from 'react'
import { getExercise, repUnit } from '../data/exercises'
import { ME, partnerKg, setPartnerKg, working, type Turn } from '../lib/crew'
import { nextAbove, nextBelow, noLoadLabel } from '../lib/loading'
import type { Draft } from '../lib/loop'
import type { SessionLog } from '../lib/session'
import type { Units } from '../lib/types'
import { showWeight, weightUnit } from '../lib/units'
import { Stepper } from './LoopParts'
import { cx } from './ui'

/** Who does what this turn, large enough to read from the bench. */
export default function TurnScreen({ session, turn, units, loadable, onDraft, change }: {
  session: SessionLog; turn: Turn; units: Units; loadable: (id: string) => number[]; onDraft: (d: Draft | undefined) => void
  change: (f: (s: SessionLog) => SessionLog) => void
}) {
  const mine = turn.roles.find((r) => r.p.id === ME)
  const e = mine && working(mine) ? session.exercises[mine.ex] : undefined
  const p = e?.plan[Math.min(e.sets.length, e.plan.length - 1)]
  const [me, setMe] = useState({ reps: p?.reps ?? 8, kg: p?.kg ?? 0 })
  useEffect(() => { onDraft(e ? { id: 'turn', ...me } : undefined); return () => onDraft(undefined) }, [e, me, onDraft])
  return (
    <div>
      <div className="mb-3"><Tip ids={['partners']} /></div>
      <p className="text-sm font-semibold uppercase tracking-widest text-accent">Round {turn.round} of {turn.rounds}</p>
      <ul className="mt-2 space-y-3">
        {turn.roles.map((r) => {
          if (!working(r)) return (
            <li key={r.p.id} className="rounded-3xl border border-line bg-surface2 p-4">
              <p className="text-lg font-bold">{r.p.name}</p>
              <p className="text-2xl font-extrabold leading-tight">{r.kind === 'spot' ? `Spot ${r.for}` : 'Rest'}</p>
              {r.kind === 'spot' && <p className="mt-1 text-sm text-muted">Hands close to the bar, only help if they get stuck.</p>}
            </li>
          )
          const log = session.exercises[r.ex], ex = getExercise(log.exId), own = r.p.id === ME, hold = repUnit(ex.id) === 'sec', step = hold ? 5 : 1
          const kg = own ? me.kg : partnerKg(session, r.p.id, r.ex), list = loadable(ex.id), up = nextAbove(list, kg), down = nextBelow(list, kg)
          const setKg = (v: number) => (own ? setMe({ ...me, kg: v }) : change((s) => setPartnerKg(s, r.p.id, ex.id, v)))
          return (
            <li key={r.p.id} className={cx('rounded-3xl border-2 bg-surface p-4', r.kind === 'lift' ? 'border-accent' : 'border-line')}>
              <p className="text-lg font-bold">{r.p.name}</p>
              <p className="text-2xl font-extrabold leading-tight [overflow-wrap:anywhere]">{ex.name}</p>
              <div className="mt-2 space-y-2">
                {own
                  ? <Stepper name={r.p.name} label={hold ? 'seconds' : 'reps'} text={String(me.reps)} onDown={me.reps > step ? () => setMe({ ...me, reps: me.reps - step }) : undefined} onUp={me.reps < 600 ? () => setMe({ ...me, reps: me.reps + step }) : undefined} />
                  : <p className="text-sm text-muted">{log.target.reps} {hold ? 'seconds' : 'reps'}</p>}
                {!noLoadLabel(ex.equipment, kg) && <Stepper name={r.p.name} label={weightUnit(units)} text={String(showWeight(kg, units))} onDown={down !== undefined ? () => setKg(down) : undefined} onUp={up !== undefined ? () => setKg(up) : undefined} />}
              </div>
            </li>
          )
        })}
      </ul>
    </div>
  )
}
