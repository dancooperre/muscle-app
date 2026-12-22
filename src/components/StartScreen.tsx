import { useEffect, useMemo, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import { getExercise, repUnit } from '../data/exercises'
import { GEAR_NAME, type GearId } from '../data/gear'
import { fmtMinutes, type Layout } from '../lib/blocks'
import { nextAbove, nextBelow, noLoadLabel } from '../lib/loading'
import type { Prefs } from '../lib/prefs'
import type { SessionLog } from '../lib/session'
import {
  START_LABEL, acceptWeights, applyStart, choicesFor, editSets, editStart, gearInUse, hasLightSets, lightDefault, skipsWarmup, totalSeconds, type StartChoice, type StartInfo,
} from '../lib/start'
import type { Units } from '../lib/types'
import { showWeight, weightUnit } from '../lib/units'
import { Badge, Button, Chip, Why } from './ui'
import Icon from './Icon'

const btn = 'flex size-11 shrink-0 items-center justify-center rounded-xl border border-line bg-surface2 transition active:scale-95 disabled:opacity-30'
/** One number with plus and minus, narrow enough for three on a phone. */
function Num({ label, name, text, onDown, onUp }: { label: string; name: string; text: string; onDown?: () => void; onUp?: () => void }) {
  return (
    <div className="flex min-w-0 items-center gap-3 min-[360px]:block" role="group" aria-label={`${name} ${label}`}>
      <p className="w-14 text-xs text-muted min-[360px]:w-auto min-[360px]:text-center">{label}</p>
      <p className="flex-1 text-center text-xl font-extrabold tabular-nums" aria-live="polite">{text}</p>
      <div className="mt-1 flex justify-center gap-1">
        <button className={btn} aria-label={`${name}: less ${label}`} disabled={!onDown} onClick={onDown}><Icon name="minus" size={16} /></button>
        <button className={btn} aria-label={`${name}: more ${label}`} disabled={!onUp} onClick={onUp}><Icon name="plus" size={16} /></button>
      </div>
    </div>
  )
}

interface Props {
  session: SessionLog
  layout: Layout
  prefs: Prefs
  units: Units
  loadable: (exId: string) => number[]
  onPrefs: (p: Partial<Prefs>) => void
  onCancel: () => void
  /** `changed` lists the exercises whose weight or reps the person set themselves */
  onStart: (s: SessionLog, l: Layout, changed: string[]) => void
}

/** One short screen before every workout: which parts today, then today's weights. "Looks good" accepts it all. */
export default function StartScreen({ session, layout, prefs, units, loadable, onPrefs, onCancel, onStart }: Props) {
  const [s, setS] = useState(session)
  const [l, setL] = useState(layout)
  const choices = useMemo(() => choicesFor(l), [l])
  const [choice, setChoice] = useState<StartChoice>(() => (prefs.startChoice && choices.includes(prefs.startChoice) ? prefs.startChoice : 'full'))
  const [light, setLight] = useState(() => prefs.keepLight ?? lightDefault(layout, session))
  const [missing, setMissing] = useState<GearId[]>([])
  const [asking, setAsking] = useState(false)
  const top = useRef<HTMLHeadingElement>(null)
  useEffect(() => { top.current?.focus() }, [])
  const opts = (c: StartChoice): StartInfo => ({ choice: c, light: skipsWarmup(c) && light && hasLightSets(l), missing })
  const gear = gearInUse(l, choice)
  const total = totalSeconds(l, s, opts(choice))

  const start = () => {
    const o = { ...opts(choice), missing: missing.filter((m) => gear.some((g) => g.id === m)) }
    onPrefs({ startChoice: choice, ...(skipsWarmup(choice) && hasLightSets(l) ? { keepLight: light } : {}) })
    onStart({ ...acceptWeights(s), start: o }, applyStart(l, o), s.exercises.filter((e, i) => e.target.kg !== session.exercises[i].target.kg || e.target.reps !== session.exercises[i].target.reps).map((e) => e.exId))
  }
  const sets = (i: number, d: 1 | -1) => { const r = editSets(s, l, i, d); setS(r.session); setL(r.layout) }

  return createPortal(
    <div className="fixed inset-0 z-[90] flex flex-col bg-bg text-text" role="dialog" aria-modal="true" aria-label="Before you start">
      <div className="flex items-center gap-2 border-b border-line bg-surface px-4 pb-2 pt-[max(0.75rem,env(safe-area-inset-top))]">
        <button onClick={onCancel} aria-label="Back" className="flex min-h-11 items-center gap-1 rounded-xl px-2 text-sm font-semibold text-muted"><Icon name="back" size={18} />Back</button>
        <p className="flex-1 text-right text-sm font-semibold tabular-nums" aria-live="polite">About {fmtMinutes(total)}</p>
      </div>
      <div className="mx-auto w-full max-w-xl flex-1 space-y-6 overflow-y-auto px-4 py-4">
        {choices.length > 1 && (
          <section>
            <h1 ref={top} tabIndex={-1} className="text-2xl font-extrabold outline-none">What are you doing today?</h1>
            <div className="mt-3 grid grid-cols-2 gap-2" role="group" aria-label="What are you doing today?">
              {choices.map((c) => (
                <Chip key={c} on={choice === c} onClick={() => setChoice(c)} className="px-3! py-2 text-left">{START_LABEL[c]}<span className="block text-xs font-normal text-muted">{fmtMinutes(totalSeconds(l, s, opts(c)))}</span></Chip>
              ))}
            </div>
            {skipsWarmup(choice) && hasLightSets(l) && (
              <div className="mt-3 rounded-2xl bg-surface2 p-3">
                <p className="text-sm font-semibold">Keep the light sets of your first big lift? About 2 min.</p>
                <div className="mt-2 flex gap-2"><Chip on={light} onClick={() => setLight(true)}>Yes</Chip><Chip on={!light} onClick={() => setLight(false)}>No</Chip></div>
              </div>
            )}
            {gear.length > 0 && (
              <div className="mt-3 rounded-2xl bg-surface2 p-3">
                <p className="text-sm">Today uses: <b>{gear.map((g) => g.name).join(', ')}</b></p>
                <p className="mt-1 text-sm font-semibold">Do you have {gear.length === 1 ? 'this' : 'these'} available right now?</p>
                <div className="mt-2 flex flex-wrap gap-2">
                  <Chip on={!asking && !missing.length} onClick={() => { setMissing([]); setAsking(false) }}>Yes</Chip>
                  {gear.length === 1
                    ? <Chip on={missing.includes(gear[0].id)} onClick={() => setMissing([gear[0].id])}>No {GEAR_NAME[gear[0].id].toLowerCase()} today</Chip>
                    : <Chip on={asking || !!missing.length} onClick={() => setAsking(true)}>Something is missing</Chip>}
                </div>
                {gear.length > 1 && (asking || missing.length > 0) && (
                  <div className="mt-2 flex flex-wrap gap-2" role="group" aria-label="Tap what is missing">{gear.map((g) => <Chip key={g.id} on={missing.includes(g.id)} onClick={() => setMissing(missing.includes(g.id) ? missing.filter((x) => x !== g.id) : [...missing, g.id])}>No {GEAR_NAME[g.id].toLowerCase()}</Chip>)}</div>
                )}
                {missing.length > 0 && <p role="status" className="mt-2 text-xs text-muted">We swap it for something that needs no equipment, today only.</p>}
              </div>
            )}
          </section>
        )}
        <section>
          <h2 className="text-2xl font-extrabold">Today's weights</h2>
          <p className="mt-1 text-sm text-muted">Change anything you like. Your number always wins.</p>
          <ul className="mt-3 space-y-3">
            {s.exercises.map((e, i) => {
              const ex = getExercise(e.exId), list = loadable(e.exId), hold = repUnit(e.exId) === 'sec', step = hold ? 5 : 1
              const up = nextAbove(list, e.target.kg), down = nextBelow(list, e.target.kg)
              const guess = e.first && !e.edited && e.source !== 'plan' && e.target.kg > 0
              const noLoad = noLoadLabel(ex.equipment, e.target.kg)
              const edit = (n: { kg?: number; reps?: number }) => setS(editStart(s, i, n, list))
              return (
                <li key={`${i}-${e.exId}`} className="rounded-2xl border border-line bg-surface p-3">
                  <div className="flex flex-wrap items-center justify-between gap-2"><p className="min-w-0 font-bold">{ex.name}</p>{guess && <Badge>Our guess</Badge>}</div>
                  {guess && <p className="text-xs text-muted">Our guess. Change it if you know better.</p>}
                  {e.ask && <p className="text-xs font-semibold text-accent">Your plan left this blank. Set your normal {e.ask.reps}-rep weight.</p>}
                  {e.lighter && <p className="text-xs text-muted">A lighter day in your plan.</p>}
                  <div className="mt-2 grid gap-2 min-[360px]:grid-cols-3 min-[360px]:gap-1">
                    <Num name={ex.name} label="sets" text={String(e.plan.length)} onDown={e.plan.length > 1 ? () => sets(i, -1) : undefined} onUp={e.plan.length < 20 ? () => sets(i, 1) : undefined} />
                    <Num name={ex.name} label={hold ? 'seconds' : 'reps'} text={String(e.target.reps)} onDown={e.target.reps > step ? () => edit({ reps: e.target.reps - step }) : undefined} onUp={e.target.reps < (hold ? 600 : 100) ? () => edit({ reps: e.target.reps + step }) : undefined} />
                    <Num name={ex.name} label={noLoad ? 'weight' : weightUnit(units)} text={noLoad ? 'none' : String(showWeight(e.target.kg, units))} onDown={down !== undefined ? () => edit({ kg: down }) : undefined} onUp={up !== undefined ? () => edit({ kg: up }) : undefined} />
                  </div>
                </li>
              )
            })}
          </ul>
          <Why>We start from the weight you last chose or used, or an estimate from your body weight and level the first time. Only weights you can load with your own equipment are shown.</Why>
        </section>
      </div>
      <div className="border-t border-line bg-surface px-4 pb-[max(0.75rem,env(safe-area-inset-bottom))] pt-3"><div className="mx-auto max-w-xl"><Button size="lg" block icon="bolt" onClick={start}>Looks good, start</Button></div></div>
    </div>,
    document.body,
  )
}
