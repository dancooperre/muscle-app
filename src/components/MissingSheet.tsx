import { useEffect, useMemo, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import { getExercise } from '../data/exercises'
import type { GearId } from '../data/gear'
import type { Loadout } from '../lib/loading'
import { itemsOf, needText, optionsFor, without, type Change } from '../lib/missing'
import { tabOf } from '../lib/picker'
import type { GenProfile } from '../lib/program'
import type { ExerciseLog } from '../lib/session'
import BuyInfo from './BuyInfo'
import Icon from './Icon'
import Thumb from './Thumb'
import { Button, IconButton } from './ui'
import { ExerciseFinder } from './WorkoutPicker'

interface Props {
  log: ExerciseLog
  /** every exercise in the workout, so nothing comes twice */
  used: string[]
  gp: GenProfile
  loadout: Loadout
  /** Saves it all. Gives back what else in the workout changed. */
  onUse: (exId: string, missing: GearId[]) => Change[]
  onClose: () => void
}
type Step = { at: 'what' | 'how'; id: string } | { at: 'offer'; id: string } | { at: 'choose' } | { at: 'done'; id: string; also: Change[] }
const nameOf = (id: string) => getExercise(id).name

/** "I don't have it": says what is missing, then picks something else until they have what it needs. */
export default function MissingSheet({ log, used, gp, loadout, onUse, onClose }: Props) {
  const [start] = useState(log.exId)
  const [missing, setMissing] = useState<GearId[]>(() => { const x = itemsOf(log.exId); return x.length === 1 ? x[0].gear : [] })
  const [passed, setPassed] = useState<string[]>([])
  const [step, setStep] = useState<Step>(() => (itemsOf(log.exId).length > 1 ? { at: 'what', id: log.exId } : { at: 'how', id: log.exId }))
  const head = useRef<HTMLHeadingElement>(null)
  const close = useRef(onClose)
  useEffect(() => { close.current = onClose })
  useEffect(() => {
    const before = document.activeElement as HTMLElement | null, old = document.body.style.overflow
    document.body.style.overflow = 'hidden'
    const key = (e: KeyboardEvent) => { if (e.key === 'Escape') close.current() }
    window.addEventListener('keydown', key)
    return () => { window.removeEventListener('keydown', key); document.body.style.overflow = old; before?.focus?.() }
  }, [])
  const at = `${step.at}-${'id' in step ? step.id : ''}`
  useEffect(() => { head.current?.focus() }, [at])

  const left = useMemo(() => without(gp, missing), [gp, missing])
  const recommend = (gone: GearId[], pass: string[]) => {
    const next = optionsFor(start, without(gp, gone), loadout, [...used, ...pass], log.alts)[0]
    setStep(next ? { at: 'offer', id: next.id } : { at: 'choose' })
  }
  const lack = (gear: GearId[]) => {
    const all = [...new Set([...missing, ...gear])]
    setMissing(all)
    if (step.at === 'what' && step.id === start) setStep({ at: 'how', id: start })
    else recommend(all, passed)
  }
  const use = (id: string) => setStep({ at: 'done', id, also: onUse(id, missing) })
  const title = step.at === 'what' ? 'What do you not have?' : step.at === 'how' ? 'No problem' : step.at === 'offer' ? 'Try this one' : step.at === 'choose' ? 'Choose an exercise' : 'All set'
  const lines = missing.length ? 'We take what you do not have off your equipment, so it is not planned again. You can change that in Settings, Equipment.' : ''

  return createPortal(
    <div role="dialog" aria-modal="true" aria-label={`Replace ${nameOf(start)}`} className="fixed inset-0 z-[110] safe-x overflow-y-auto overscroll-contain bg-bg text-text">
      <div className="mx-auto w-full max-w-md px-4 pb-[calc(2rem+env(safe-area-inset-bottom))] pt-[max(1rem,env(safe-area-inset-top))]">
        <header className="mb-4 flex items-center gap-3"><IconButton icon="x" label="Close" onClick={onClose} /><h1 ref={head} tabIndex={-1} className="min-w-0 flex-1 text-xl font-extrabold outline-none">{title}</h1></header>
        <div className="space-y-4">
          {step.at === 'what' && <>
            <p>{nameOf(step.id)} needs more than one thing. Tap the one you do not have.</p>
            <div className="grid gap-2">{itemsOf(step.id).map((x) => <Button key={x.label} variant="secondary" block onClick={() => lack(x.gear)}>{x.label[0].toUpperCase() + x.label.slice(1)}</Button>)}</div>
          </>}
          {step.at === 'how' && <>
            <p className="text-lg">Do you want to choose an exercise instead of {nameOf(start)}, or should I recommend one?</p>
            <div className="grid gap-2">
              <Button size="lg" block onClick={() => recommend(missing, passed)}>Recommend one</Button>
              <Button size="lg" block variant="secondary" onClick={() => setStep({ at: 'choose' })}>Let me choose</Button>
            </div>
            {lines && <p className="text-sm text-muted">{lines}</p>}
          </>}
          {step.at === 'offer' && <>
            <div className="flex items-center gap-3 rounded-2xl border border-accent bg-accent/10 p-3"><Thumb ex={getExercise(step.id)} /><p className="min-w-0 flex-1"><span className="block text-lg font-bold">{nameOf(step.id)}</span><span className="block text-sm text-muted">Works your {getExercise(step.id).primary.join(' and ')}. {needText(step.id)}</span></p></div>
            <div className="grid gap-2">
              <Button size="lg" block icon="check" onClick={() => use(step.id)}>Use this one</Button>
              {itemsOf(step.id).length > 0 && <Button block variant="secondary" onClick={() => { const x = itemsOf(step.id); if (x.length === 1) lack(x[0].gear); else setStep({ at: 'what', id: step.id }) }}>I don't have that either</Button>}
              <Button block variant="secondary" onClick={() => { const all = [...passed, step.id]; setPassed(all); recommend(missing, all) }}>Show me another</Button>
              <Button block variant="ghost" onClick={() => setStep({ at: 'choose' })}>Let me choose</Button>
            </div>
          </>}
          {step.at === 'choose' && <>
            <p className="text-sm text-muted">Best ones for the same muscle first. You can also search for any exercise.</p>
            <ExerciseFinder key={missing.join()} gp={left} loadout={loadout} used={used} open first={tabFor(start)} canRemove={false} onChoose={use} />
            <Button block variant="secondary" onClick={() => { setPassed([]); recommend(missing, []) }}>Recommend one</Button>
          </>}
          {step.at === 'done' && <>
            <p role="status" className="flex items-start gap-2 text-lg font-semibold"><Icon name="check" size={24} className="mt-0.5 shrink-0 text-accent" />{nameOf(step.id)} replaces {nameOf(start)}.</p>
            {step.also.length > 0 && <div><p className="font-semibold">These needed it too:</p><ul className="mt-1 space-y-1 text-sm">{step.also.map((c) => <li key={c.i}>{c.to ? `${nameOf(c.to)} replaces ${nameOf(c.from)}.` : `Nothing fits in place of ${nameOf(c.from)}. Skip it today.`}</li>)}</ul></div>}
            {missing.length > 0 && <p className="text-sm text-muted">It is off your equipment list, so your next workouts leave it out. Got one later? Add it in Settings, Equipment.</p>}
            {missing.filter((g) => g !== 'flat-bench' || !missing.includes('adj-bench')).map((g) => <BuyInfo key={g} gear={g} />)}
            <Button size="lg" block onClick={onClose}>Back to my workout</Button>
          </>}
        </div>
      </div>
    </div>, document.body)
}
const tabFor = (id: string) => (getExercise(id).custom ? undefined : tabOf(id))
