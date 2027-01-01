import { useEffect, useMemo, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import { Link } from 'react-router-dom'
import { getExercise, repUnit } from '../data/exercises'
import { countText, isMain } from '../data/mainlifts'
import { GEAR_NAME, type GearId } from '../data/gear'
import { fmtMinutes, type Layout } from '../lib/blocks'
import { acceptPush, applyPushSet, pastWith, pushOffers, pushSetFor, undoPush, type PushMemory } from '../lib/coach'
import { nextAbove, nextBelow, noLoadLabel } from '../lib/loading'
import { MAX_CREW, newCrew } from '../lib/crew'
import type { Prefs } from '../lib/prefs'
import { hasRotations, testsFirst } from '../lib/rotation'
import type { GenProfile } from '../lib/program'
import type { Target } from '../lib/progress'
import type { ExerciseLog, SessionLog } from '../lib/session'
import { SPOT_LABEL, aloneSwap, barsTip, effortText, isBarbellPress, needsSpot, spotExercise, spotOf, swapFirst, type SpotAnswer } from '../lib/spot'
import {
  START_LABEL, acceptWeights, applyStart, choicesFor, editSets, editStart, gearInUse, hasLightSets, lightDefault, skipsWarmup, totalSeconds, type StartChoice, type StartInfo,
} from '../lib/start'
import { buildTest, isHeavyPick, needsAdult, pickTests, waitsForHelp, type MaxEst, type StrengthState, type TestCtx } from '../lib/strength'
import type { Units } from '../lib/types'
import { fmtMax, fmtWeight, showWeight, weightUnit } from '../lib/units'
import { Badge, Button, Chip, Why } from './ui'
import Icon from './Icon'
import MaxWhy from './MaxWhy'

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

export interface CoachProps {
  gp: GenProfile
  age: number
  date: string
  /** a deload week or a Spent day: nothing gets heavier, nothing is tested */
  easyDay: boolean
  history: Record<string, SessionLog>
  progress: Record<string, Target>
  pushes: Record<string, PushMemory>
  maxes: Record<string, MaxEst>
  strength?: StrengthState
  /** the exercise as the app would plan it today, for a swap */
  logFor: (exId: string, from: ExerciseLog) => ExerciseLog
}
interface Props {
  session: SessionLog
  layout: Layout
  prefs: Prefs
  units: Units
  coach: CoachProps
  /** the phone owner's first name */
  me: string
  /** partners' weights from earlier workouts, by first name */
  partners: Record<string, Record<string, number>>
  loadable: (exId: string) => number[]
  onPrefs: (p: Partial<Prefs>) => void
  onStay: (exId: string) => void
  onCancel: () => void
  /** `picks` holds the weights and reps the person set themselves, by exercise */
  onStart: (s: SessionLog, l: Layout, picks: Record<string, ExerciseLog>) => void
}

/** One short screen before every workout: which parts, who can spot, then today's weights. "Looks good" accepts it all. */
export default function StartScreen({ session, layout, prefs, units, coach, me, partners, loadable, onPrefs, onStay, onCancel, onStart }: Props) {
  const { gp, age, date, easyDay } = coach
  const asksSpot = useMemo(() => needsSpot(session), [session])
  const swapFor = (e: ExerciseLog, all: ExerciseLog[]) => (isBarbellPress(e.exId) ? aloneSwap(e, gp, all.map((x) => x.exId), loadable) : undefined)

  /** Put every exercise in the shape this answer asks for. A swapped lift goes back to the barbell first. */
  const withSpot = (list: ExerciseLog[], orig: Record<number, ExerciseLog>, spot: SpotAnswer | undefined): { list: ExerciseLog[]; orig: Record<number, ExerciseLog> } => {
    const kept: Record<number, ExerciseLog> = {}
    const plain = list.map((e, i) => orig[i] ?? undoPush(e, loadable(e.exId)))
    const out = plain.map((e, i) => {
      const alt = spot === 'neither' && swapFirst(gp.level) && e.source !== 'plan' ? swapFor(e, plain) : undefined
      if (alt) { kept[i] = e; return coach.logFor(alt, e) }
      return spotExercise(e, spot, loadable(e.exId))
    })
    return { list: out, orig: kept }
  }

  const [spot, setSpot] = useState<SpotAnswer | undefined>(asksSpot ? prefs.spot : undefined)
  const [state, setState] = useState(() => { const r = withSpot(session.exercises, {}, asksSpot ? prefs.spot : undefined); return { s: { ...session, exercises: r.list }, orig: r.orig } })
  const [l, setL] = useState(layout)
  const { s, orig } = state
  const setS = (f: (s: SessionLog) => SessionLog) => setState((x) => ({ ...x, s: f(x.s) }))
  const setEx = (i: number, f: (e: ExerciseLog) => ExerciseLog) => setS((x) => ({ ...x, exercises: x.exercises.map((e, k) => (k === i ? f(e) : e)) }))

  const choices = useMemo(() => choicesFor(l), [l])
  const [choice, setChoice] = useState<StartChoice>(() => (prefs.startChoice && choices.includes(prefs.startChoice) ? prefs.startChoice : 'full'))
  const [light, setLight] = useState(() => prefs.keepLight ?? lightDefault(layout, session))
  const [missing, setMissing] = useState<GearId[]>([])
  const [asking, setAsking] = useState(false)
  const [needAnswer, setNeedAnswer] = useState(false)
  const [testPick, setTestPick] = useState<boolean>()
  // always starts at "Just me": nobody should be counted on as a spotter by accident
  const [count, setCount] = useState(1)
  const [names, setNames] = useState<string[]>(() => Array.from({ length: MAX_CREW - 1 }, (_, i) => prefs.crew?.[i] ?? ''))
  const [pushSets, setPushSets] = useState<string[]>([])
  const top = useRef<HTMLHeadingElement>(null)
  const spotRef = useRef<HTMLElement>(null)
  useEffect(() => { top.current?.focus() }, [])

  const tctx: TestCtx = { strength: coach.strength, maxes: coach.maxes, level: gp.level, age, injuries: gp.injuries, date, easyDay, loadable }
  const canTests = pickTests(s, spot, tctx)
  const adult = needsAdult(age), needHelp = waitsForHelp(s, spot, tctx)
  // brand new to a lift: learn the move first, then find the max. They can still say yes today.
  const newToIt = gp.level === 'new' && canTests.some((i) => !pastWith(s.exercises[i].exId, coach.history, date).length)
  const testing1 = testPick ?? !(adult || newToIt)
  const tests = testing1 ? canTests : []
  const offers = pushOffers({ ...s, exercises: s.exercises.map((e) => undoPush(e, loadable(e.exId))) }, { progress: coach.progress, pushes: coach.pushes, level: gp.level, date, easyDay }).filter((i) => !tests.includes(i))
  const pushSetOf = (e: ExerciseLog) => pushSetFor(e, { spot, level: gp.level, age, injuries: gp.injuries, easyDay, past: pastWith(e.exId, coach.history, date), loadable: loadable(e.exId) })

  // what really runs: tests and push sets are only added at the end, so the numbers below stay easy to change
  const group = count > 1
  const pressDay = s.exercises.some((e) => spotOf(e.exId) === 'spotter') || Object.values(orig).some((e) => spotOf(e.exId) === 'spotter')
  const askGroup = group && pressDay
  const ready: SessionLog = { ...s, crew: group ? newCrew(me, names.slice(0, count - 1), askGroup && spot === 'spotter', partners) : undefined, exercises: s.exercises.map((e, i) => {
    if (tests.includes(i)) return buildTest(e, tctx)
    const p = pushSets.includes(e.exId) ? pushSetOf(e) : undefined
    return p ? applyPushSet(e, p) : e
  }) }

  const opts = (c: StartChoice): StartInfo => ({ choice: c, light: skipsWarmup(c) && light && hasLightSets(l), missing, ...(asksSpot && spot ? { spot } : {}) })
  const gear = gearInUse(l, choice)
  const today = testsFirst(ready, l)
  const total = totalSeconds(today, ready, opts(choice))
  const tip = barsTip(s, spot, gp.gear ?? [])

  const pickSpot = (a: SpotAnswer | undefined) => {
    setSpot(a); setNeedAnswer(false); setPushSets([])
    setState((x) => { const r = withSpot(x.s.exercises, x.orig, a); return { s: { ...x.s, exercises: r.list }, orig: r.orig } })
  }
  const pickCount = (n: number) => {
    // the question changes with the group, so an answer from before does not carry over
    if (asksSpot && (n > 1) !== group) pickSpot(n > 1 ? undefined : prefs.spot)
    setCount(n)
  }
  const takeSwap = (i: number, to: string) => setState((x) => ({ orig: { ...x.orig, [i]: x.s.exercises[i] }, s: { ...x.s, exercises: x.s.exercises.map((e, k) => (k === i ? coach.logFor(to, e) : e)) } }))
  const keepBar = (i: number) => setState((x) => {
    const o = { ...x.orig }, was = o[i]
    delete o[i]
    return { orig: o, s: { ...x.s, exercises: x.s.exercises.map((e, k) => (k === i && was ? spotExercise(was, 'neither', loadable(was.exId)) : e)) } }
  })
  const start = () => {
    if (asksSpot && !spot) { setNeedAnswer(true); spotRef.current?.scrollIntoView({ block: 'center' }); return }
    const o = { ...opts(choice), missing: missing.filter((m) => gear.some((g) => g.id === m)) }
    onPrefs({ startChoice: choice, ...(skipsWarmup(choice) && hasLightSets(l) ? { keepLight: light } : {}), ...(asksSpot && spot && !group ? { spot } : {}), ...(group ? { crew: names.slice(0, count - 1).map((n) => n.trim()) } : {}) })
    onStart({ ...acceptWeights(ready), start: o }, applyStart(today, o), Object.fromEntries(s.exercises.filter((e) => e.edited).map((e) => [e.exId, e])))
  }
  const sets = (i: number, d: 1 | -1) => { const r = editSets(s, l, i, d); setS(() => r.session); setL(r.layout) }

  return createPortal(
    <div className="fixed inset-0 z-[90] safe-x flex flex-col bg-bg text-text" role="dialog" aria-modal="true" aria-label="Before you start">
      <div className="flex items-center gap-2 border-b border-line bg-surface px-4 pb-2 pt-[max(0.75rem,env(safe-area-inset-top))]">
        <button onClick={onCancel} aria-label="Back" className="flex min-h-11 items-center gap-1 rounded-xl px-2 text-sm font-semibold text-muted"><Icon name="back" size={18} />Back</button>
        <p className="flex-1 text-right text-sm font-semibold tabular-nums" aria-live="polite">About {fmtMinutes(total)}</p>
      </div>
      <div className="mx-auto w-full max-w-xl flex-1 space-y-6 overflow-y-auto px-4 py-4">
        {choices.length > 1 && (
          <section>
            <h1 ref={top} tabIndex={-1} className="text-2xl font-extrabold outline-none">What are you doing today?</h1>
            <div className="mt-3 grid grid-cols-[repeat(auto-fit,minmax(min(100%,7.5rem),1fr))] gap-2" role="group" aria-label="What are you doing today?">
              {choices.map((c) => (
                <Chip key={c} on={choice === c} onClick={() => setChoice(c)} className="px-3! py-2 text-left">{START_LABEL[c]}<span className="block text-xs font-normal text-muted">{fmtMinutes(totalSeconds(today, ready, opts(c)))}</span></Chip>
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
          <h2 className="text-xl font-extrabold">How many people are training today?</h2>
          <div className="mt-3 grid grid-cols-4 gap-2" role="group" aria-label="How many people are training today?">
            {[1, 2, 3, 4].map((n) => <Chip key={n} on={count === n} onClick={() => pickCount(n)} className="px-1!">{n === 1 ? 'Just me' : n}</Chip>)}
          </div>
          {group && (
            <div className="mt-3 rounded-2xl bg-surface2 p-3">
              <p className="text-sm font-semibold">First names (optional)</p>
              <div className="mt-2 space-y-2">
                {names.slice(0, count - 1).map((n, i) => <input key={i} value={n} maxLength={20} autoComplete="off" aria-label={`Partner ${i + 1} first name`} placeholder={`Partner ${i + 1}`} onChange={(e) => setNames(names.map((x, k) => (k === i ? e.target.value : x)))} className="min-h-11 w-full rounded-xl border border-line bg-surface px-3 text-base" />)}
              </div>
              <Why>Names stay on this phone. You take turns: everyone does every exercise once a round, and we remember each person's weights. Their sets never change your records or targets.</Why>
            </div>
          )}
        </section>

        {asksSpot && (
          <section ref={spotRef}>
            <h2 className="text-xl font-extrabold">{askGroup ? 'Will someone spot you on the big presses?' : 'Do you have a spotter or safety bars?'}</h2>
            {askGroup ? (
              <div className="mt-3 grid grid-cols-2 gap-2" role="group" aria-label="Will someone spot you on the big presses?">
                <Chip on={spot === 'spotter'} onClick={() => pickSpot('spotter')}>Yes</Chip><Chip on={spot === 'neither'} onClick={() => pickSpot('neither')}>No</Chip>
              </div>
            ) : <div className="mt-3 grid grid-cols-[repeat(auto-fit,minmax(4.9rem,1fr))] gap-2" role="group" aria-label="Do you have a spotter or safety bars?">
              {(Object.keys(SPOT_LABEL) as SpotAnswer[]).map((a) => <Chip key={a} on={spot === a} onClick={() => pickSpot(a)} className="px-1!">{SPOT_LABEL[a]}</Chip>)}
            </div>}
            {needAnswer && <p role="alert" className="mt-2 text-sm font-semibold text-danger">Tap one first, so your weights are safe today.</p>}
            {spot === 'neither' && <p role="status" className="mt-2 text-sm">That's okay. We'll go a little lighter so you don't have to fail.</p>}
            {tip && <p className="mt-2 text-sm text-muted">{tip}</p>}
            <Why>A spotter or safety bars catch the weight if you can't finish. Without them, heavy barbell lifts go about 5% lighter today. Your saved weights stay the same.</Why>
          </section>
        )}

        {(canTests.length > 0 || needHelp.length > 0) && (
          <section className="rounded-2xl border border-accent/60 bg-accent/10 p-3">
            <h2 className="font-bold">Find your max</h2>
            <p className="mt-1 text-sm">Your max is the heaviest weight you can lift <b>once</b> with clean form.{canTests.length > 0 && <> Today: <b>{canTests.map((i) => getExercise(s.exercises[i].exId).name).join(', ')}</b>.</>}</p>
            {canTests.length > 0 && <>
              <p className="mt-1 text-sm">3 lighter sets first, then one rep at a time with 3 minutes of rest. Stop when your form breaks.{hasRotations(l) && tests.length > 0 ? ' It comes first, then the rest of the workout rotates.' : ''}</p>
              <p className="mt-2 text-sm font-semibold">{adult ? 'Is a coach, trainer or other adult who knows lifting next to you?' : newToIt ? 'New to this lift? Do it 2 or 3 workouts first, so the move is solid. Then test it.' : 'Test today?'}</p>
              <div className="mt-2 flex flex-wrap gap-2" role="group" aria-label="Find your max today">
                <Chip on={testing1} onClick={() => setTestPick(true)}>{adult ? 'Yes, test today' : 'Test today'}</Chip>
                <Chip on={!testing1} onClick={() => setTestPick(false)}>Not today</Chip>
              </div>
            </>}
            {needHelp.length > 0 && <p className="mt-2 text-sm">{needHelp.map((i) => getExercise(s.exercises[i].exId).name).join(', ')}: a max needs a spotter or safety bars. Nobody there? Use dumbbells, or test it another day.</p>}
            <Why>Sets at a percentage of your max fit you better than a guess. Studies find it works at least as well for strength as picking a weight by feel or by reps, and that a one-rep max is a reliable test for beginners and older people too. For kids and teens it is safe when they know the move and a trained adult is next to them. <Link className="font-semibold text-accent underline" to="/credits">Sources</Link></Why>
          </section>
        )}

        <section>
          <h2 className="text-2xl font-extrabold">Today's weights</h2>
          <p className="mt-1 text-sm text-muted">Change anything you like. Your number always wins.</p>
          <ul className="mt-3 space-y-3">
            {s.exercises.map((e, i) => {
              const ex = getExercise(e.exId), list = loadable(e.exId), hold = repUnit(e.exId) === 'sec', step = hold ? 5 : 1
              const up = nextAbove(list, e.target.kg), down = nextBelow(list, e.target.kg)
              const testing = tests.includes(i) ? ready.exercises[i] : undefined
              const guess = e.first && !e.edited && e.source !== 'plan' && e.target.kg > 0 && !testing
              const noLoad = noLoadLabel(ex.equipment, e.target.kg)
              const edit = (n: { kg?: number; reps?: number }) => setS((x) => editStart(x, i, n, list))
              const offer = offers.includes(i) ? coach.progress[e.exId]?.offer : undefined
              const extra = testing ? undefined : pushSetOf(e)
              const max = coach.maxes[e.exId]
              const effort = spotOf(e.exId) !== 'none' ? effortText(e.exId, spot) : undefined
              const alt = spot === 'neither' && !orig[i] ? swapFor(e, s.exercises) : undefined
              const hint = e.sugg && e.sugg.n !== e.sugg.from ? e.sugg : undefined
              return (
                <li key={`${i}-${e.exId}`} className="rounded-2xl border border-line bg-surface p-3">
                  <div className="flex flex-wrap items-center justify-between gap-2"><p className="min-w-0 font-bold">{ex.name}</p>{guess && <Badge>Our guess</Badge>}{testing && <Badge tone="accent">Test today</Badge>}{e.push && <Badge tone="accent">Push week</Badge>}</div>
                  {guess && <p className="text-xs text-muted">Our guess. Change it if you know better.</p>}
                  {testing && <p className="mt-1 text-sm font-semibold">{countText(ex, units)}</p>}
                  {e.ask && <p className="text-xs font-semibold text-accent">Your plan left this blank. Set your normal {e.ask.reps}-rep weight.</p>}
                  {e.lighter && <p className="text-xs text-muted">Lighter on purpose today.</p>}
                  {e.base && <p className="text-xs text-muted">About 5% lighter because nobody is spotting you today. Your saved weight stays {fmtWeight(e.base.kg, units)}.</p>}
                  {orig[i] && (
                    <div className="mt-2 rounded-xl bg-surface2 p-2 text-sm">
                      <p>Instead of {getExercise(orig[i].exId).name}, because {ex.equipment === 'dumbbells' ? 'dumbbells are easy to put down' : 'a machine is safe'} when you train alone.</p>
                      <Button size="sm" variant="secondary" className="mt-2" onClick={() => keepBar(i)}>Keep the barbell, lighter</Button>
                    </div>
                  )}
                  {alt && <Button size="sm" variant="ghost" icon="swap" className="mt-1" onClick={() => takeSwap(i, alt)}>Use {getExercise(alt).name} instead</Button>}
                  {offer && !e.push && (
                    <div className="mt-2 rounded-xl border border-accent/60 bg-accent/10 p-2 text-sm" role="group" aria-label={`Push week for ${ex.name}`}>
                      <p className="font-semibold">{e.target.kg > 0 ? <>Push week: try {fmtWeight(offer.kg, units)}? You hit every rep at {fmtWeight(e.target.kg, units)}.</> : <>Want to add {fmtWeight(offer.kg, units)}? You did them all without extra weight. A plate or a backpack works.</>}</p>
                      <div className="mt-2 flex flex-wrap gap-2">
                        <Button size="sm" onClick={() => setEx(i, (x) => acceptPush(x, offer, list))}>Let's go</Button>
                        <Button size="sm" variant="secondary" onClick={() => onStay(e.exId)}>{e.target.kg > 0 ? `Stay at ${showWeight(e.target.kg, units)}` : 'No extra weight'}</Button>
                      </div>
                    </div>
                  )}
                  {e.push && <Button size="sm" variant="ghost" icon="undo" onClick={() => setEx(i, (x) => undoPush(x, list))}>Back to {fmtWeight(e.push.from.kg, units)}</Button>}
                  {testing?.test ? (
                    <p className="mt-2 rounded-xl bg-surface2 p-2 text-sm">Warm up with {testing.plan.filter((p) => p.kind === 'ramp').map((p) => `${p.reps} × ${fmtWeight(p.kg, units)}`).join(', then ')}. Then try <b>1 rep at {fmtWeight(testing.target.kg, units)}</b> and go up from there. After that, {testing.plan.filter((p) => p.kind === 'back').length === 1 ? 'a normal set' : `${testing.plan.filter((p) => p.kind === 'back').length} normal sets`} at a percentage of your max.</p>
                  ) : (
                    <div className="mt-2 grid gap-2 min-[360px]:grid-cols-3 min-[360px]:gap-1">
                      <Num name={ex.name} label="sets" text={String(e.plan.length)} onDown={e.plan.length > 1 ? () => sets(i, -1) : undefined} onUp={e.plan.length < 20 ? () => sets(i, 1) : undefined} />
                      <Num name={ex.name} label={hold ? 'seconds' : 'reps'} text={String(e.target.reps)} onDown={e.target.reps > step ? () => edit({ reps: e.target.reps - step }) : undefined} onUp={e.target.reps < (hold ? 600 : 100) ? () => edit({ reps: e.target.reps + step }) : undefined} />
                      <Num name={ex.name} label={noLoad ? 'weight' : weightUnit(units)} text={noLoad ? 'none' : String(showWeight(e.target.kg, units))} onDown={down !== undefined ? () => edit({ kg: down }) : undefined} onUp={up !== undefined ? () => edit({ kg: up }) : undefined} />
                    </div>
                  )}
                  {!testing && isMain(ex) && e.edited && isHeavyPick(e.target.kg, max) && <p role="status" className="mt-2 text-sm font-semibold">That is above 85% of your max ({fmtMax(max!.kg!, units)}). Fine if you feel strong.</p>}
                  {effort && !testing && <p className="mt-2 text-sm">{effort}</p>}
                  {extra && (
                    <Chip on={pushSets.includes(e.exId)} className="mt-2 w-full px-3! py-2 text-left" onClick={() => setPushSets(pushSets.includes(e.exId) ? pushSets.filter((x) => x !== e.exId) : [...pushSets, e.exId])}>
                      {pushSets.includes(e.exId) ? 'Push set added' : 'Add a push set'}<span className="block text-xs font-normal text-muted">Last set: {extra.heavier ? `${fmtWeight(extra.kg, units)}, as many clean reps as you can` : 'same weight, a few extra clean reps'}, with your spotter.</span>
                    </Chip>
                  )}
                  {hint && !testing && e.plan.length !== hint.n && <Button size="sm" variant="ghost" className="mt-1" onClick={() => sets(i, hint.n > e.plan.length ? 1 : -1)}>Use the suggestion: {hint.n} sets</Button>}
                  {hint && !testing && <Why>{hint.why}</Why>}
                  {isMain(ex) && max?.kg !== undefined && <MaxWhy max={max} kg={e.target.kg} reps={e.target.reps} testing={!!testing} units={units} />}
                  {max?.kg === undefined && max?.reps !== undefined && !testing && <p className="mt-1 text-xs text-muted">Your best: {max.reps} clean reps.</p>}
                </li>
              )
            })}
          </ul>
          <Why>We start from the weight you last chose or used, or an estimate from your body weight and level the first time. Only weights you can load with your own equipment are shown. Main lifts can have a max, and then your weight is a percentage of it. Extra exercises have no max: use the most weight you can do for the reps.</Why>
        </section>
      </div>
      <div className="border-t border-line bg-surface px-4 pb-[max(0.75rem,env(safe-area-inset-bottom))] pt-3"><div className="mx-auto max-w-xl"><Button size="lg" block icon="bolt" onClick={start}>Looks good, start</Button></div></div>
    </div>,
    document.body,
  )
}
