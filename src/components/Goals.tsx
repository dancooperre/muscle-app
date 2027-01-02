import { useMemo, useState, type FormEvent } from 'react'
import { getExercise } from '../data/exercises'
import { FAR, MAX_GOALS, PCTS, TEXT_MAX, aboutWeight, bestBefore, goalLine, goalName, goalYear, kindsFor, liftsFor, mostWorkouts, reviewDue, shownGoals, sortGoals, weekPicks, weeksLeft, weightRoom, workoutPicks, yearEnd, type GoalKind, type MyGoal, type Placed } from '../lib/mygoals'
import { tooLight } from '../lib/goals'
import { isMinor } from '../lib/shakes'
import { shortDate } from '../lib/timeset'
import { toast } from '../lib/toast'
import { weekAvg } from '../lib/trend'
import { fmtWeight, readWeight, weightUnit } from '../lib/units'
import { ymd } from '../lib/week'
import { isComplete, useStore } from '../store'
import Confetti from './Confetti'
import { GoalHelpCard } from './GoalHelp'
import Icon, { type IconName } from './Icon'
import { Button, Card, Chip, Field, LinkButton, ProgressBar, Why, inputCls } from './ui'

/** Their goals and what they did, the same everywhere. */
export function useGoals() {
  const { goals, sessions, logs, weights, planner, typedMax, profile, food } = useStore(), hide = !!food.hideNumbers
  return useMemo(() => {
    const source = { sessions, logs, weights, planner, typedMax }, today = ymd(new Date()), list = shownGoals(goals, profile, hide)
    return { source, today, list, ...sortGoals(list, source, today) }
  }, [goals, sessions, logs, weights, planner, typedMax, profile, hide])
}
const change = (id: string, f: (g: MyGoal) => MyGoal) => useStore.getState().setGoals((l) => l.map((g) => (g.id === id ? f(g) : g)))
export const letGo = (g: MyGoal) => { change(g.id, (x) => ({ ...x, gone: ymd(new Date()) })); toast('Let go. Goals change, and that is fine.') }
export const bringBack = (g: MyGoal) => change(g.id, ({ gone: _, ...x }) => x)
/** They say they did it. `on`: during a look back it counts for that year. */
export const didIt = (g: MyGoal, on: string) => { change(g.id, (x) => ({ ...x, done: on < x.made ? x.made : on, seen: true })); toast('You did it. Well done!') }

/** One goal with how far it is. */
export function GoalRow({ x, on, children }: { x: Placed; /** the day a tick counts for */ on?: string; children?: React.ReactNode }) {
  const units = useStore((s) => s.units), { goal: g, st } = x, name = goalName(g, units)
  return (
    <li className="py-3">
      <div className="flex items-start gap-3">
        <span className={`mt-0.5 flex size-9 shrink-0 items-center justify-center rounded-xl ${st.done ? 'bg-accent text-accent-ink' : 'bg-surface2 text-accent'}`}><Icon name={st.done ? 'check' : 'target'} size={18} /></span>
        <div className="min-w-0 flex-1">
          <p className="break-words font-bold leading-snug">{name}</p>
          <p className="text-sm text-muted">{st.done ? `Reached on ${shortDate(st.done)}${st.done.slice(0, 4) === ymd(new Date()).slice(0, 4) ? '' : `, ${st.done.slice(0, 4)}`}` : goalLine(g, st, units)}</p>
          {!st.done && g.kind !== 'own' && <div className="mt-2"><ProgressBar value={Math.round(st.at * 100)} max={100} label={name} /></div>}
          {!st.done && g.kind === 'own' && on && <div role="group" aria-label={`How far are you: ${name}`} className="mt-2 grid grid-cols-2 gap-2">
            {FAR.map((v, k) => <Chip key={v} on={(g.far ?? 0) === k} onClick={() => change(g.id, (y) => ({ ...y, far: k as 0 | 1 | 2 }))}>{v}</Chip>)}
            <Chip on={false} onClick={() => didIt(g, on)}>I did it</Chip>
          </div>}
          {children}
        </div>
      </div>
    </li>
  )
}

const KIND: Record<GoalKind, { icon: IconName; title: string; hint: string }> = {
  workouts: { icon: 'workout', title: 'Do a number of workouts', hint: 'Counts by itself' },
  weeks: { icon: 'calendar', title: 'Train every week', hint: 'Weeks with 2 workouts or more. A week off takes nothing away' },
  stronger: { icon: 'bolt', title: 'Get stronger on an exercise', hint: 'Measured against your own best' },
  reps: { icon: 'flame', title: 'Do more reps', hint: 'Such as push-ups or pull-ups' },
  lift: { icon: 'trophy', title: 'Lift a certain weight', hint: 'Such as your first big bench press' },
  weight: { icon: 'progress', title: 'Reach a body weight', hint: 'At a healthy pace' },
  own: { icon: 'edit', title: 'In my own words', hint: 'Anything you want. You tick it off yourself' },
}
const IDEAS = ['Learn to squat with good form', 'Eat breakfast every day', 'Run a mile without stopping', 'Try a new sport', 'Sleep enough on school or work nights']

/** Pick a kind, then how much. The app suggests numbers that fit their plan. */
export function AddGoal({ onSaved, onClose }: { onSaved: () => void; onClose?: () => void }) {
  const { profile: p, units, weights, food, setGoals } = useStore()
  const { source, today, open } = useGoals()
  const [kind, setKind] = useState<GoalKind>()
  const [n, setN] = useState<number>(), [typed, setTyped] = useState(''), [exId, setEx] = useState(''), [text, setText] = useState('')
  const year = goalYear(today), due = yearEnd(year), days = p.daysPerWeek ?? 3
  const pick = (k: GoalKind | undefined) => { setKind(k); setN(undefined); setTyped(''); setEx(''); setText('') }
  if (open.length >= MAX_GOALS) return <Card><p className="text-sm">You have {MAX_GOALS} goals. Reach one or let one go, then you can add another.</p></Card>
  if (!kind) return (
    <Card>
      <h2 className="text-lg font-bold">What kind of goal?</h2>
      <ul className="mt-2 divide-y divide-line">{kindsFor(p, food.hideNumbers).map((k) => (
        <li key={k}><button type="button" onClick={() => pick(k)} className="flex min-h-14 w-full items-center gap-3 py-2 text-left">
          <span className="flex size-9 shrink-0 items-center justify-center rounded-xl bg-surface2 text-accent"><Icon name={KIND[k].icon} size={18} /></span>
          <span className="min-w-0 flex-1"><span className="block font-semibold">{KIND[k].title}</span><span className="block text-sm text-muted">{KIND[k].hint}</span></span>
          <Icon name="chevron" size={18} className="text-muted" />
        </button></li>
      ))}</ul>
      {onClose && <Button variant="ghost" size="sm" onClick={onClose}>Not now</Button>}
    </Card>
  )

  const value = typed.trim() === '' ? undefined : Number(typed.trim().replace(',', '.')), bad = value !== undefined && !(value > 0)
  const lifts = kind === 'stronger' || kind === 'lift' || kind === 'reps' ? liftsFor(source, kind, today, p.injuries) : []
  const ex = exId || lifts[0], from = ex && (kind === 'stronger' || kind === 'lift' || kind === 'reps') ? bestBefore(source, kind, ex, today) : 0
  const body = weekAvg(weights, today)?.kg ?? p.weightKg ?? 0, room = kind === 'weight' && p.heightCm ? weightRoom({ heightCm: p.heightCm }, body, today, due) : undefined
  // what is typed wins over a suggestion that was tapped
  const count = value !== undefined ? Math.round(value) : n, kg = value !== undefined ? readWeight(value, units) : undefined
  let error = bad ? 'Type a number above 0.' : '', goal: Partial<MyGoal> | undefined
  if (!error) switch (kind) {
    case 'workouts': { const most = mostWorkouts(days, today, due); if (count && count > most) error = `Your plan has ${days} workouts a week, so ${most} is the most until then. Rest days make you stronger too.`; else if (count) goal = { n: count }; break }
    case 'weeks': { const most = weeksLeft(today, due); if (count && count > most) error = `There are ${most} weeks left until then.`; else if (count) goal = { n: count }; break }
    case 'stronger': if (n && from) goal = { n, exId: ex, from }; break
    case 'reps': if (count && count <= from) error = `You already did ${from}. Aim a little higher.`; else if (count && count > 100) error = 'Pick 100 reps or fewer.'; else if (count && ex) goal = { n: count, exId: ex, from }; break
    case 'lift': if (kg && kg <= from + 0.05) error = `You already lifted ${fmtWeight(from, units)}. Aim a little higher.`; else if (kg && kg > 500) error = 'That looks too heavy. Check the number.'; else if (kg && ex) goal = { kg, exId: ex, from }; break
    case 'weight': if (kg && room && (kg > room.max + 0.05 || kg < room.min - 0.05)) error = `At a healthy pace you can be between ${fmtWeight(room.min, units)} and ${fmtWeight(room.max, units)} by then.`; else if (kg && Math.abs(kg - body) < 0.3) error = 'That is about what you weigh now.'; else if (kg && body) goal = { kg, from: body }; break
    case 'own': if (text.trim()) goal = { text: text.trim() }; break
  }
  const save = (e: FormEvent) => {
    e.preventDefault()
    if (!goal || error) return
    setGoals((l) => [...l, { ...goal, id: `${Date.now().toString(36)}${Math.random().toString(36).slice(2, 6)}`, kind, made: today, due }])
    toast('Goal saved'); pick(undefined); onSaved()
  }
  const chips = kind === 'workouts' ? workoutPicks(days, today, due) : kind === 'weeks' ? weekPicks(today, due) : kind === 'reps' ? [5, 10, 20, 30, 50].filter((x) => x > from).slice(0, 4) : []
  const box = (label: string, hint?: string) => <Field label={label} hint={hint}><input className={inputCls} inputMode="decimal" autoComplete="off" value={typed} aria-invalid={!!error} onChange={(e) => { setTyped(e.target.value); setN(undefined) }} /></Field>
  return (
    <Card>
      <form onSubmit={save} className="space-y-4">
        <h2 className="text-lg font-bold">{KIND[kind].title}</h2>
        {lifts.length > 0 && <Field label="Which exercise?"><select className={inputCls} value={ex} onChange={(e) => { setEx(e.target.value); setN(undefined); setTyped('') }}>{lifts.map((id) => <option key={id} value={id}>{getExercise(id).name}</option>)}</select></Field>}
        {kind === 'stronger' && !lifts.length && <p className="text-sm">Do an exercise with a weight once, in a workout or in your maxes. Then you can pick it here, because this goal is measured from your own best.</p>}
        {!lifts.length && (kind === 'lift' || kind === 'reps') && <p className="text-sm">The exercises for this goal can bother a sore spot from your answers. Pick another kind for now.</p>}
        {kind === 'stronger' && lifts.length > 0 && <div role="group" aria-label="How much stronger?" className="flex flex-wrap gap-2">{PCTS.map((x) => <Chip key={x} on={n === x} onClick={() => setN(x)}>{x}% stronger</Chip>)}</div>}
        {from > 0 && kind !== 'stronger' && <p className="text-sm text-muted">Your best so far: {kind === 'reps' ? `${from} ${from === 1 ? 'rep' : 'reps'}` : fmtWeight(from, units)}</p>}
        {chips.length > 0 && (kind !== 'reps' || lifts.length > 0) && <div role="group" aria-label="How many?" className="flex flex-wrap gap-2">{chips.map((x) => <Chip key={x} on={count === x} onClick={() => { setN(x); setTyped('') }}>{x} {kind === 'reps' ? 'reps' : kind}</Chip>)}</div>}
        {(kind === 'workouts' || kind === 'weeks' || (kind === 'reps' && lifts.length > 0)) && box('Or type your own number')}
        {kind === 'lift' && lifts.length > 0 && box(`Weight in ${weightUnit(units)}`, 'It counts once you log one clean rep with it.')}
        {kind === 'weight' && room && box(`Body weight in ${weightUnit(units)}`, `About ${fmtWeight(body, units)} now. The average of your week counts, not one weigh-in.`)}
        {kind === 'weight' && !!error && tooLight(p) && <p className="text-sm">You already weigh less than what is healthy for your height, so gaining is the way to go. If you feel you must lose weight, please talk to a doctor.</p>}
        {kind === 'own' && <>
          <Field label="Your goal" hint="It stays on your phone."><input className={inputCls} maxLength={TEXT_MAX} value={text} onChange={(e) => setText(e.target.value)} /></Field>
          <div role="group" aria-label="Ideas" className="flex flex-wrap gap-2">{IDEAS.map((x) => <Chip key={x} on={text === x} onClick={() => setText(x)}>{x}</Chip>)}</div>
          {aboutWeight(text) && (isMinor(p) || tooLight(p)) && <p role="status" className="rounded-2xl bg-surface2 p-3 text-sm">{isMinor(p) ? 'You are still growing, so your weight should change too. If your weight worries you, talk with a parent or your doctor. Goals like getting stronger or feeling fitter work better.' : 'If you feel you must lose weight, please talk to a doctor first.'}</p>}
        </>}
        {error && <p role="status" className="text-sm font-semibold text-danger">{error}</p>}
        {kind === 'workouts' && !error && count && <p className="text-sm text-muted">About {Math.max(1, Math.round((count / weeksLeft(today, due)) * 10) / 10)} a week.</p>}
        {kind !== 'own' && <p className="text-sm text-muted">Until the end of {year}. It counts from today, by itself.</p>}
        {kind === 'lift' && from > 0 && kg && !error && kg > from * 1.4 ? <p className="text-sm">That is a big step, so give it time. Your plan goes up bit by bit, and this goal can go on into the next year.</p> : null}
        <Button type="submit" block disabled={!goal || !!error}>Save this goal</Button>
        <Button variant="ghost" block onClick={() => pick(undefined)}>Pick another kind</Button>
      </form>
    </Card>
  )
}

/** On the Plan tab: the look back in January, a goal they just reached, or the first question. One at a time. */
export function GoalsCard({ only }: { /** the simple Plan: news stands on the page, and what asks something waits with the other questions */ only?: 'news' | 'ask' }) {
  const { planner, setPlanner, units, goals, profile } = useStore(), { source, today, list, done } = useGoals()
  const ask = (k: string) => setPlanner((x) => ({ asked: { ...x.asked, [k]: today } }))
  const year = reviewDue(list, source, planner.asked, today), fresh = done.filter((x) => !x.goal.seen && !x.goal.gone)
  if (only === 'ask' && (year || fresh.length)) return null
  if (year) return (
    <Card tone="hero" help="year">
      <p className="text-xs font-semibold uppercase tracking-widest text-accent">New year</p>
      <h2 className="mt-1 text-2xl font-extrabold">Your {year} in review</h2>
      <p className="mt-1 text-sm">Look back on what you did{list.length ? ' and the goals you set' : ''}. Then pick new goals for {year + 1}.</p>
      <LinkButton to={`/year?y=${year}`} variant="primary" size="lg" block icon="trophy" className="mt-4">See my {year}</LinkButton>
      <Button variant="ghost" size="sm" block className="mt-1" onClick={() => ask(`reviewlater:${year}`)}>Later</Button>
    </Card>
  )
  if (fresh.length) return (
    <Card tone="hero">
      <Confetti pieces={40} />
      <h2 className="text-xl font-extrabold">You reached {fresh.length === 1 ? 'a goal' : `${fresh.length} goals`}!</h2>
      <ul className="mt-1 space-y-1">{fresh.map((x) => <li key={x.goal.id} className="flex items-start gap-2"><Icon name="check" size={18} className="mt-1 text-accent" /><span className="min-w-0 break-words">{goalName(x.goal, units)}</span></li>)}</ul>
      <div className="mt-3 flex flex-wrap gap-2">
        <LinkButton to="/goals?new=1" variant="primary" size="sm" onClick={() => markSeen(fresh)}>Set a new one</LinkButton>
        <Button size="sm" variant="secondary" onClick={() => markSeen(fresh)}>Nice</Button>
      </div>
    </Card>
  )
  if (goals.length || planner.asked.goals || Object.keys(planner.asked).some((k) => k.startsWith('review:'))) return isComplete(profile) ? <GoalHelpCard p={profile} only={only} /> : null
  if (only === 'news') return null
  return (
    <Card tone="hero">
      <h2 className="font-bold">What do you want to reach in {goalYear(today)}?</h2>
      <p className="mt-1 text-sm text-muted">Set a goal or two. We keep track, and each January you look back on them.</p>
      <div className="mt-3 flex flex-wrap gap-2"><LinkButton to="/goals?new=1" variant="primary" size="sm">Set my goals</LinkButton><Button size="sm" variant="ghost" onClick={() => ask('goals')}>Not now</Button></div>
    </Card>
  )
}
const markSeen = (l: Placed[]) => useStore.getState().setGoals((g) => g.map((x) => (l.some((y) => y.goal.id === x.id) ? { ...x, seen: true } : x)))

/** The goals they work on, short, on Plan and Progress. */
export function GoalsList() {
  const { open, done } = useGoals()
  return (
    <Card help="goals">
      <div className="flex flex-wrap items-center justify-between gap-2"><h2 className="font-bold">My goals</h2><LinkButton to="/goals" size="sm" icon="target">{open.length || done.length ? 'All goals' : 'Set a goal'}</LinkButton></div>
      {open.length > 0 ? <ul className="mt-1 divide-y divide-line">{open.slice(0, 3).map((x) => <GoalRow key={x.goal.id} x={x} />)}</ul>
        : <p className="mt-2 text-sm text-muted">{done.length ? 'You reached them all. Time for a new one?' : 'Pick what you want to reach, and we keep track of it.'}</p>}
      {open.length > 3 && <p className="text-sm text-muted">And {open.length - 3} more.</p>}
    </Card>
  )
}
export const WhyGoals = () => <Why label="How do goals work?">We work out from your workouts how far you are, so you only tick the ones in your own words. A goal never changes your plan by itself. When one is behind, we may offer an extra workout now and then, and you decide. Not there by the end of the year? Then it goes on into the next one, or you let it go.</Why>
