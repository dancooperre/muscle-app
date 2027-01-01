import { useState } from 'react'
import { Navigate, useNavigate, useSearchParams } from 'react-router-dom'
import { AddGoal, GoalRow, WhyGoals, bringBack, letGo, useGoals } from '../components/Goals'
import { GoalHelpLine } from '../components/GoalHelp'
import { Button, Card, LinkButton, Screen, SectionTitle } from '../components/ui'
import { goalName, goalYear, reviewYears, yearOf } from '../lib/mygoals'
import { ymd } from '../lib/week'
import { isComplete, useStore } from '../store'

/** Goals they set for themselves. `?first=1`: the last step of getting started. `?new=1`: opens with a new goal. */
export default function Goals() {
  const [params] = useSearchParams(), nav = useNavigate()
  const { profile, units, planner, setPlanner } = useStore(), { source, today, list, open, done, gone } = useGoals()
  const first = params.get('first') === '1', [adding, setAdding] = useState(first || params.get('new') === '1')
  if (!isComplete(profile)) return <Navigate to="/quiz" replace />
  const year = goalYear(today), years = reviewYears(list, source, today)
  const toPlan = () => { if (!planner.asked.goals) setPlanner((x) => ({ asked: { ...x.asked, goals: ymd(new Date()) } })); nav('/plan') }
  return (
    <Screen title={first ? 'What do you want to reach?' : 'My goals'} kicker={first ? 'Last step' : `Goals for ${year}`} subtitle={first ? 'Set a goal or two. We keep track, and each January you look back on them.' : undefined}
      action={first ? undefined : <LinkButton to="/plan" size="sm" icon="back">Plan</LinkButton>}>
      {open.length > 0 && <Card tone="hero">
        <h2 className="font-bold">Working on it</h2>
        <ul className="divide-y divide-line">{open.map((x) => (
          <GoalRow key={x.goal.id} x={x} on={today}>
            {!first && <GoalHelpLine g={x.goal} p={profile} />}
            <div className="mt-1 flex flex-wrap items-center justify-between gap-2"><span className="text-xs text-muted">{x.goal.due < today ? `Set in ${yearOf(x.goal.made)}, still going` : `Until the end of ${yearOf(x.goal.due)}`}</span><Button size="sm" variant="ghost" aria-label={`Let go: ${goalName(x.goal, units)}`} onClick={() => letGo(x.goal)}>Let it go</Button></div>
          </GoalRow>
        ))}</ul>
      </Card>}
      {adding ? <AddGoal onSaved={() => setAdding(false)} onClose={first ? undefined : () => setAdding(false)} /> : <Button block icon="plus" variant={first ? 'secondary' : 'primary'} onClick={() => setAdding(true)}>{open.length ? 'Add another goal' : 'Add a goal'}</Button>}
      {first && <Button block size="lg" variant={open.length ? 'primary' : 'ghost'} onClick={toPlan}>{open.length ? 'Go to my plan' : 'Skip for now'}</Button>}
      {!first && done.length > 0 && <Card><h2 className="font-bold">Reached</h2><ul className="divide-y divide-line">{done.map((x) => <GoalRow key={x.goal.id} x={x} />)}</ul></Card>}
      {!first && years.length > 0 && <div>
        <SectionTitle>Look back</SectionTitle>
        <div className="grid gap-2">{years.map((y) => <LinkButton key={y} to={`/year?y=${y}`} block icon="trophy">{y === yearOf(today) ? `My ${y} so far` : `My ${y} in review`}</LinkButton>)}</div>
      </div>}
      {!first && gone.length > 0 && <Card><details><summary className="flex min-h-11 cursor-pointer items-center font-semibold">Goals I let go ({gone.length})</summary>
        <ul className="divide-y divide-line">{gone.map((g) => <li key={g.id} className="flex flex-wrap items-center justify-between gap-2 py-2"><span className="min-w-0 flex-1 break-words text-sm">{goalName(g, units)}</span><Button size="sm" variant="secondary" aria-label={`Bring back: ${goalName(g, units)}`} onClick={() => bringBack(g)}>Bring it back</Button></li>)}</ul>
      </details></Card>}
      <WhyGoals />
    </Screen>
  )
}
