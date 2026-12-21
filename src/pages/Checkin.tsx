import { useMemo, useState } from 'react'
import { Link, Navigate, useNavigate } from 'react-router-dom'
import { isComplete, useStore } from '../store'
import { Card, Page, Why, btnGhost, btnPrimary } from '../components/ui'
import { DAY_NAMES, busyDaysFrom, effectiveTrainingDays, hasSports } from '../lib/plan'
import { addDays, logsInWeek, planWeek, weekKey, weeklyKcalAdjust } from '../lib/week'
import { calorieTarget, proteinTarget } from '../lib/nutrition'
import { greet } from '../lib/name'

const chip = (on: boolean) => `min-h-12 rounded-xl border text-center font-medium ${on ? 'border-accent bg-accent/15 text-accent' : 'border-line bg-card'}`

/** Sunday check-in: sports days for the coming week, then rebuild next week's workouts around them. */
export default function Checkin() {
  const nav = useNavigate()
  const { profile, logs, weeks, saveWeek } = useStore()
  const today = useMemo(() => new Date(), [])
  const thisKey = weekKey(today)
  const nextKey = weekKey(addDays(today, 7))
  const [picked, setPicked] = useState<number[]>(() => weeks[nextKey]?.sportsDays ?? weeks[thisKey]?.sportsDays ?? (isComplete(profile) ? busyDaysFrom(profile) : []))
  if (!isComplete(profile) || !hasSports(profile)) return <Navigate to="/plan" replace />
  const p = profile

  const lastWeekLogs = logsInWeek(logs, thisKey)
  const adj = weeklyKcalAdjust(lastWeekLogs)
  const eff = effectiveTrainingDays(p)
  const kcal = calorieTarget({ sex: p.sex, kg: p.weightKg, cm: p.heightCm, age: p.age, days: eff, goal: p.goal })
  const protein = proteinTarget(p.weightKg).grams
  const preview = planWeek({ profile: p, key: nextKey, baseKcal: kcal, baseProtein: protein, sportsDays: picked, logs: [], kcalAdjust: adj.kcal })
  const toggle = (d: number) => setPicked((l) => (l.includes(d) ? l.filter((x) => x !== d) : [...l, d].sort((a, b) => a - b)))
  const accept = () => {
    saveWeek(nextKey, { sportsDays: picked, kcalAdjust: adj.kcal, acceptedAt: Date.now() })
    nav('/plan')
  }
  const spent = lastWeekLogs.filter((l) => l.feel === 'spent').length

  return (
    <Page title={`${greet(p.name)}, let's plan next week`} kicker="Sunday check-in">
      <Card>
        <h2 className="text-lg font-bold">Last week</h2>
        <p className="mt-1 text-sm text-muted">
          {lastWeekLogs.length === 0 ? 'You did not log any sport.' : `You logged ${lastWeekLogs.length} ${lastWeekLogs.length === 1 ? 'session' : 'sessions'}, ${spent} felt Spent.`}
        </p>
        <Why>{adj.why}</Why>
      </Card>

      <Card>
        <h2 className="text-lg font-bold">How many sports days do you have this coming week, and which days?</h2>
        <div className="mt-3 grid grid-cols-4 gap-2" role="group" aria-label="Sports days next week">
          {DAY_NAMES.map((n, d) => <button key={n} aria-pressed={picked.includes(d)} onClick={() => toggle(d)} className={chip(picked.includes(d))}>{n}</button>)}
        </div>
        <p className="mt-3 font-semibold" aria-live="polite">{picked.length === 0 ? 'No sports days' : `${picked.length} sports ${picked.length === 1 ? 'day' : 'days'}: ${picked.map((d) => DAY_NAMES[d]).join(', ')}`}</p>
      </Card>

      <Card>
        <h2 className="text-lg font-bold">Your workouts next week</h2>
        <ul className="mt-2 divide-y divide-line">
          {preview.days.map((d) => (
            <li key={d.name} className="flex min-h-11 items-center justify-between">
              <span className="font-medium">{d.name}</span>
              <span className="text-right">
                <span className={d.focus === 'Rest' ? 'text-muted' : 'font-semibold text-accent'}>{d.focus}{d.light ? ' (light)' : ''}</span>
                {d.busy && <span className="block text-xs text-muted">sports day</span>}
              </span>
            </li>
          ))}
        </ul>
        <p className="mt-2 text-sm text-muted">{preview.days[0].kcal.toLocaleString()} kcal and {protein} g protein a day.</p>
        <Why>Lifting days avoid your sports days and back-to-back lifting where we can. {adj.why}</Why>
      </Card>

      <button onClick={accept} className={btnPrimary}>Use this plan for next week</button>
      <Link to="/plan" className={`${btnGhost} w-full`}>Not now</Link>
    </Page>
  )
}
