import { useMemo, type ReactNode } from 'react'
import { Navigate, useNavigate, useSearchParams } from 'react-router-dom'
import Confetti from '../components/Confetti'
import { GoalRow, bringBack, letGo, useGoals } from '../components/Goals'
import { Medal } from '../components/badges'
import { Button, Card, LinkButton, Screen } from '../components/ui'
import { getExercise } from '../data/exercises'
import { carryOn, goalName, goalYear, reviewYears, standing, yearOf, yearReview } from '../lib/mygoals'
import { shortDate } from '../lib/timeset'
import { fmtWeight } from '../lib/units'
import { useStore } from '../store'

const Big = ({ n, children }: { n: number; children: ReactNode }) => <div className="rounded-2xl bg-surface2 p-3"><p className="text-3xl font-extrabold tabular-nums">{n.toLocaleString('en-US')}</p><p className="text-sm text-muted">{children}</p></div>
const SHOWN = 8

/** The look back at one year: what they did, the goals they reached and the ones on their way. Then new goals. */
export default function Year() {
  const [params] = useSearchParams(), nav = useNavigate()
  const { units, planner, setPlanner, setGoals, prefs } = useStore(), { source, today, list } = useGoals()
  const years = useMemo(() => reviewYears(list, source, today), [list, source, today])
  // asked for, or else the newest year that is over
  const want = Number(params.get('y')), year = years.includes(want) ? want : years.find((y) => y < yearOf(today)) ?? years[0]
  const r = useMemo(() => (year ? yearReview(year, list, source, today) : undefined), [year, list, source, today])
  if (!r) return <Navigate to="/goals" replace />
  const now = r.year === yearOf(today), fresh = r.year === yearOf(today) - 1 && !planner.asked[`review:${r.year}`]
  const finish = () => {
    setGoals((l) => carryOn(l, source, today))
    setPlanner((x) => ({ asked: { ...x.asked, [`review:${r.year}`]: today } }))
    nav('/goals?new=1')
  }
  // big ones first, the newest of those on top
  const rank = { big: 0, medium: 1, small: 2 }, badges = prefs.streaks === false ? [] : [...r.badges].reverse().sort((a, b) => rank[a.size] - rank[b.size])
  return (
    <Screen title={now ? `Your ${r.year} so far` : `Your ${r.year} in review`} kicker={r.part ? `Since ${shortDate(r.from)}` : 'The whole year'} action={<LinkButton to="/goals" size="sm" icon="back">Goals</LinkButton>}>
      {fresh && r.done.length > 0 && <Confetti pieces={60} />}
      <Card tone="hero">
        <h2 className="text-xl font-extrabold">{now ? 'What you did up to now' : 'Look what you did'}</h2>
        <div className="mt-3 grid grid-cols-[repeat(auto-fit,minmax(7.5rem,1fr))] gap-2">
          <Big n={r.story.workouts}>{r.story.workouts === 1 ? 'workout' : 'workouts'}</Big>
          {r.done.length > 0 && <Big n={r.done.length}>{r.done.length === 1 ? 'goal reached' : 'goals reached'}</Big>}
          {r.bests > 0 && <Big n={r.bests}>{r.bests === 1 ? 'new personal best' : 'new personal bests'}</Big>}
          {r.weeks > 0 && <Big n={r.weeks}>{r.weeks === 1 ? 'steady week' : 'steady weeks'}</Big>}
        </div>
        {(r.story.favourite || r.story.lifts.length > 0) && <ul className="mt-3 space-y-1.5 text-sm">
          {r.story.favourite && <li>Your most trained exercise: <b>{getExercise(r.story.favourite).name}</b></li>}
          {r.story.lifts.map((l) => <li key={l.exId}>{getExercise(l.exId).name}: {fmtWeight(l.first.kg, units)} to <b>{fmtWeight(l.best.kg, units)}</b></li>)}
        </ul>}
      </Card>
      {r.done.length > 0 && <Card help="year-goals"><h2 className="text-lg font-bold">Goals you reached</h2><ul className="divide-y divide-line">{r.done.map((x) => <GoalRow key={x.goal.id} x={x} />)}</ul></Card>}
      {r.going.length > 0 && <Card>
        <h2 className="text-lg font-bold">Goals you are getting to</h2>
        <p className="mt-1 text-sm text-muted">{now ? 'Every bit counts.' : 'These go on in the new year. Does one not fit you anymore? Let it go.'}</p>
        <ul className="divide-y divide-line">{r.going.map((x) => {
          const later = now ? undefined : standing(x.goal, source, today).done, name = goalName(x.goal, units)
          return <GoalRow key={x.goal.id} x={x} on={fresh && !x.goal.gone ? r.to : undefined}>
            {later ? <p className="mt-1 text-sm font-semibold text-accent">You got there on {shortDate(later)}.</p>
              : x.goal.gone ? <div className="mt-1 flex flex-wrap items-center justify-between gap-2"><span className="text-sm text-muted">You let this one go.</span>{fresh && <Button size="sm" variant="secondary" aria-label={`Keep: ${name}`} onClick={() => bringBack(x.goal)}>Keep it</Button>}</div>
              : fresh && <Button size="sm" variant="ghost" aria-label={`Let go: ${name}`} onClick={() => letGo(x.goal)}>Let it go</Button>}
          </GoalRow>
        })}</ul>
      </Card>}
      {!r.done.length && !r.going.length && <Card><h2 className="font-bold">No goals set in {r.year}</h2><p className="mt-1 text-sm text-muted">Your workouts count all the same. Pick a goal now, and next January you can look back on it.</p></Card>}
      {badges.length > 0 && <Card>
        <h2 className="text-lg font-bold">Badges you earned</h2>
        <ul className="mt-3 grid grid-cols-[repeat(auto-fill,minmax(6.5rem,1fr))] gap-x-2 gap-y-4">{badges.slice(0, SHOWN).map((b) => <li key={b.id} className="text-center"><Medal badge={b} className="mx-auto size-20" /><span className="mt-1 block text-sm font-semibold leading-tight">{b.name}</span></li>)}</ul>
        {badges.length > SHOWN && <LinkButton to="/badges" size="sm" className="mt-4">And {badges.length - SHOWN} more</LinkButton>}
      </Card>}
      {fresh ? <Button size="lg" block icon="target" onClick={finish}>Set my goals for {goalYear(today)}</Button> : <LinkButton to="/goals?new=1" block icon="plus">Add a new goal</LinkButton>}
    </Screen>
  )
}
