import { Suspense, lazy, useEffect, useRef, useState } from 'react'
import { Link } from 'react-router-dom'
import { useStore } from '../store'
import type { Profile, Units } from '../lib/types'
import { addDays, ymd } from '../lib/week'
import { GOAL_LABEL } from '../lib/nutrition'
import { inWords } from '../lib/plain'
import { STAGE_LABEL, isMinor } from '../lib/shakes'
import { shortDate } from '../lib/timeset'
import { applyChange, keepPlan, quietWeeks, targetsFor, type Tuning } from '../lib/tuning'
import { sundayPath } from '../lib/path'
import { HARD, planSince, stallFix, type Check, type Choice, type Hard, type Offer } from '../lib/weekcheck'
import { cardioDays } from '../lib/cardio'
import { useCheck } from '../lib/useCheck'
import { fmtWeight, showWeight, weightUnit } from '../lib/units'
import { STEP } from '../lib/simple'
import { gainIn, periodAt, weightSeries } from '../lib/spans'
import type { Daily } from '../lib/trend'
import Spans from './Spans'
import MeasureHow from './MeasureHow'
import BodyInput from './BodyInput'
import { Button, Card, Chip, Why } from './ui'

const WeightChart = lazy(() => import('./WeightChart'))

/** "Up 0.8 lb this week. Your target is 0.4 to 0.9 lb." */
/** `week` is the change since last Sunday, for the simple layout: a week there runs from Monday to Sunday. */
export function resultLine(c: Check, units: Units, week?: number): string {
  const { before } = c.trend, change = week ?? c.trend.change, when = week !== undefined && new Date().getDay() !== 0 ? 'so far this week' : 'this week'
  if (c.trend.now === undefined) return 'Weigh in to see how your week went.'
  if (change === undefined || before === undefined) return 'That is a good start. Next week we can show how you are doing.'
  const dir = Math.abs(change) < 0.05 ? 'About the same as last week.' : `${change > 0 ? 'Up' : 'Down'} ${fmtWeight(Math.abs(change), units)} ${when}.`
  if (c.status === 'maint') return `${dir} You are at maintenance, so staying about the same is the goal.`
  if (c.status === 'young') return dir
  if (c.aim.min < 0 && c.aim.max > 0) return `${dir} Your target is to stay within ${fmtWeight((c.aim.max / 100) * before, units)} a week.`
  const lose = c.aim.max < 0, [lo, hi] = [c.aim.min, c.aim.max].map((x) => Math.abs((x / 100) * before)).sort((a, b) => a - b)
  return `${dir} Your target is ${lose ? 'to lose ' : ''}${fmtWeight(lo, units).replace(/ \D+$/, '')} to ${fmtWeight(hi, units)}.`
}
const NOTE: Partial<Record<Check['status'], string>> = {
  early: 'Too early to judge. Water moves the scale in the first 2 weeks of a plan, so we only watch for now.',
  rough: 'This is a rough guess from very few weigh-ins. Weigh in 2 or 3 times a week for a clear answer.',
  ok: 'You are right where you should be. Keep going.',
  quiet: 'You chose to keep your plan, so we will look at it again later.',
}

/** This week from Monday to Sunday, only in the simple layout. */
export const weekGain = (w: Daily, today: string): number | undefined => (STEP.spans ? gainIn(weightSeries(w), periodAt('week', today, today), today) : undefined)
/** The weekly weight question, what it means, and at most one offer to change the plan. */
export default function WeightCheck({ p }: { p: Profile }) {
  const { weights, waists, units, setWeight, setWaist, tuning, setTuning, food, path: saved, setPath, programStart } = useStore()
  const today = ymd(new Date())
  const { input, check } = useCheck(p, today)
  const [done, setDone] = useState<string>()
  const last = Object.keys(weights).sort().pop(), lastWaist = Object.keys(waists).sort().pop()
  const waistDue = p.age >= 18 && (!lastWaist || lastWaist < ymd(addDays(new Date(), -28)) || lastWaist === today)
  const from = ymd(addDays(new Date(), -41))
  const chart = Object.keys(weights).filter((d) => d >= from).length >= 2
  // the shake stage follows the trend, and the Eat tab says why
  const stage = check.stage, had = tuning.stage?.id
  const settle = !!stage && had !== stage.id && (!had || check.status === 'ok')
  useEffect(() => { if (settle && stage) setTuning({ ...tuning, stage: { id: stage.id, since: today } }) }, [settle]) // eslint-disable-line react-hooks/exhaustive-deps

  // the projected path moves up with them. It is only a line, so nothing is asked and nothing in the plan changes.
  const path = sundayPath(saved, { p, weights, today, since: planSince({ programStart, tuning }), maintUntil: tuning.maintUntil })
  const moved = !!path && JSON.stringify(path) !== JSON.stringify(saved)
  useEffect(() => { if (moved && path) setPath(path) }, [moved, path?.date, path?.kg]) // eslint-disable-line react-hooks/exhaustive-deps

  // after Save, on to the waist when it is due, and else to what comes after this card
  const quiet = isMinor(p) || !!food.hideNumbers
  const box = useRef<HTMLDivElement>(null)
  const goOn = (from: 'weight' | 'waist') => window.setTimeout(() => {
    const waist = from === 'weight' ? document.getElementById('waist') : null
    if (waist) { waist.focus({ preventScroll: true }); waist.scrollIntoView({ block: 'center', behavior: 'smooth' }) }
    else if (from === 'waist') box.current?.nextElementSibling?.scrollIntoView({ block: 'start', behavior: 'smooth' })
  }, 50)

  return (
    <div ref={box}><Card tone="hero">
      <label htmlFor="weigh" className="block text-lg font-bold leading-snug">What do you weigh today?</label>
      <p className="mb-3 mt-1 text-sm text-muted">Best in the morning, before you eat. You can skip this.</p>
      <BodyInput key={`w${units}`} id="weigh" name="Weight" kind="weight" units={units} value={weights[today]} hint={last ? weights[last] : p.weightKg} onSave={(v) => { setWeight(today, v); goOn('weight') }} />
      <Link to="/scale" className="inline-flex min-h-11 items-center text-sm font-medium text-accent">My scale shows more than weight</Link>
      {(check.trend.now !== undefined) && <p className="mt-2 font-semibold" role="status">{resultLine(check, units, weekGain(weights, today))}</p>}
      {NOTE[check.status] && !done && <p className="mt-1 text-sm text-muted">{NOTE[check.status]}</p>}
      {STEP.spans && last && <div className="mt-3"><Spans series={weightSeries(weights)} today={today} name="Weight" unit={weightUnit(units)} round={(g) => showWeight(g, units)}>{(x) => <Suspense fallback={<div style={{ height: 170 }} />}><WeightChart weights={weights} from={x.from} to={x.to < today ? x.to : today} period={x} aim={check.status === 'maint' || check.status === 'young' ? undefined : check.aim} units={units} height={170} /></Suspense>}</Spans></div>}
      {!STEP.spans && chart && <div className="mt-3"><Suspense fallback={<div style={{ height: 170 }} />}><WeightChart weights={weights} from={from} to={today} aim={check.status === 'maint' || check.status === 'young' ? undefined : check.aim} units={units} height={170} /></Suspense></div>}

      {check.doctor && <p className="mt-3 rounded-2xl bg-surface2 p-3 text-sm"><b>Your weight has dropped quickly for 3 weeks.</b> If you did not plan that, or you feel unwell, please talk to a doctor.</p>}
      {done && <p role="status" className="mt-3 rounded-2xl border border-accent/60 bg-accent/10 p-3 text-sm font-semibold">{done}</p>}
      {check.offer && !done && <OfferPanel key={check.offer.kind} offer={check.offer} p={p} tuning={tuning} input={input} date={today} hide={quiet}
        onKeep={() => { setTuning(keepPlan(tuning, check.offer!.kind, today)); setDone(`Okay, your plan stays the same. We will not ask again for ${quietWeeks(check.offer!.kind)} weeks.`) }}
        onTake={(c, pick) => { const o = check.offer!, r = applyChange(p, tuning, c.change, { date: today, kind: o.kind, title: quiet ? inWords(c.label) : c.label, pick, stage: o.stage }); setTuning(r.tuning, r.profile); setDone(Object.keys(c.change).length ? 'Done. Your plan is updated. You can bring the old one back on the Progress tab.' : 'Great. We look at it again in 2 weeks.') }} />}

      {waistDue && (
        <div className="mt-4 border-t border-line pt-4">
          <label htmlFor="waist" className="block font-semibold">Once a month: your waist (optional)</label>
          <p className="mb-2 mt-1 text-sm text-muted">Measure around your belly button, relaxed.</p>
          <MeasureHow spot="waist" />
          <BodyInput key={`c${units}`} id="waist" name="Waist" kind="waist" units={units} value={waists[today]} hint={lastWaist ? waists[lastWaist] : undefined} onSave={(v) => { setWaist(today, v); goOn('waist') }} />
        </div>
      )}
      <Why>
        We compare your average weight this week with last week, not single days. {check.waist ? `Your waist is ${check.waist === 'same' ? 'about the same' : check.waist === 'up' ? 'growing' : 'getting smaller'}. ` : ''}{check.lifts ? `Your big lifts are ${check.lifts === 'same' ? 'holding steady' : `going ${check.lifts}`}. ` : ''}The scale alone cannot tell muscle from fat, so we look at your weight, your waist and your big lifts together.
        {check.stage ? ` Shake stage: ${STAGE_LABEL[tuning.stage?.id ?? check.stage.id]}.` : ''}
      </Why>
    </Card></div>
  )
}

function OfferPanel({ offer, p, tuning, input, date, hide, onKeep, onTake }: { offer: Offer; p: Profile; tuning: Tuning; input: Parameters<typeof stallFix>[0]; date: string; hide: boolean; onKeep: () => void; onTake: (c: Choice, pick?: string) => void }) {
  const [picked, setPicked] = useState<Hard[]>([])
  const fix = offer.ask ? stallFix(input, picked) : undefined
  const choices = offer.ask ? (fix ? [...fix.choices, ...offer.choices] : []) : offer.choices
  const [sel, setSel] = useState(0)
  const c = choices[Math.min(sel, choices.length - 1)]
  const toggle = (id: Hard) => { setSel(0); setPicked((x) => (id === 'nothing' ? (x.includes(id) ? [] : [id]) : x.includes(id) ? x.filter((y) => y !== id) : [...x.filter((y) => y !== 'nothing'), id])) }
  return (
    <div className="mt-4 rounded-2xl border border-accent/60 bg-surface2 p-3">
      <h3 className="font-bold">{offer.title}</h3>
      <p className="mt-1 text-sm text-muted">{offer.why}</p>
      {offer.ask && (
        <div className="mt-3">
          <p className="font-semibold" id="hard">What was hardest these 2 weeks?</p>
          <div className="mt-2 flex flex-wrap gap-2" role="group" aria-labelledby="hard">{HARD.map((h) => <Chip key={h.id} on={picked.includes(h.id)} onClick={() => toggle(h.id)}>{h.label}</Chip>)}</div>
        </div>
      )}
      {fix && <div className="mt-3"><p className="font-bold">{fix.title}</p><ul className="mt-1 space-y-1 text-sm">{fix.tips.map((t) => <li key={t} className="flex gap-2"><span aria-hidden className="text-accent">•</span>{t}</li>)}</ul></div>}
      {choices.length > 1 && <div className="mt-3 flex flex-wrap gap-2" role="group" aria-label="Choose one">{choices.map((x, k) => <Chip key={x.id} on={x === c} onClick={() => setSel(k)}>{hide ? inWords(x.label) : x.label}</Chip>)}</div>}
      {c && (
        <>
          {c.note && <p className="mt-2 text-sm">{c.note}</p>}
          {Object.keys(c.change).length > 0 && <Compare p={p} tuning={tuning} c={c} date={date} hide={hide} />}
          <div className="mt-3 grid gap-2">
            <Button block onClick={() => onTake(c, fix ? (c.id === 'maint' ? 'maint' : fix.id) : undefined)}>{Object.keys(c.change).length ? 'Use new plan' : hide ? inWords(c.label) : c.label}</Button>
            <Button block variant="secondary" onClick={onKeep}>Keep my plan</Button>
          </div>
        </>
      )}
      {offer.ask && !c && <Button block variant="ghost" className="mt-2" onClick={onKeep}>Not now</Button>}
    </div>
  )
}

/** Old and new, side by side. Only the lines that say something. */
function Compare({ p, tuning, c, date, hide }: { p: Profile; tuning: Tuning; c: Choice; date: string; hide: boolean }) {
  const next = applyChange(p, tuning, c.change, { date, kind: '', title: '' })
  const q = { ...p, ...next.profile }, a = targetsFor(p, tuning, date), b = targetsFor(q, next.tuning, date)
  const train = (x: Profile, t: Tuning) => [`${x.daysPerWeek} workouts`, ...(x.workoutMins ? [`${x.workoutMins} min`] : []), ...(x.goal === 'cut' ? [`${cardioDays(x, t.cardio)} cardio`] : [])].join(', ')
  const rows: [string, string, string][] = [
    ...(p.goal !== q.goal ? [['Goal', GOAL_LABEL[p.goal], GOAL_LABEL[q.goal]] as [string, string, string]] : []),
    ...(hide ? [] : [['Calories', `${a.kcal.toLocaleString()}`, `${b.kcal.toLocaleString()}`], ['Protein', `${a.protein} g`, `${b.protein} g`]] as [string, string, string][]),
    ['Training a week', train(p, tuning), train(q, next.tuning)],
    ...(p.goal === 'cut' && next.tuning.steps !== tuning.steps ? [['Extra steps', `+${tuning.steps.toLocaleString()}`, `+${next.tuning.steps.toLocaleString()}`] as [string, string, string]] : []),
    ...(next.tuning.maintUntil && next.tuning.maintUntil !== tuning.maintUntil ? [['Until', '', shortDate(next.tuning.maintUntil)] as [string, string, string]] : []),
  ]
  return (
    <table className="mt-3 w-full table-fixed text-left text-sm">
      <thead><tr className="text-muted"><th className="w-[30%] py-1 font-medium"><span className="sr-only">What</span></th><th className="py-1 font-medium">Now</th><th className="py-1 font-medium">New</th></tr></thead>
      <tbody>{rows.map(([k, x, y]) => <tr key={k} className="border-t border-line align-top"><th scope="row" className="py-2 pr-2 font-medium text-muted">{k}</th><td className="py-2 pr-2 [overflow-wrap:anywhere]">{x}</td><td className={x === y ? 'py-2' : 'py-2 font-bold text-accent'}>{y}</td></tr>)}</tbody>
    </table>
  )
}
