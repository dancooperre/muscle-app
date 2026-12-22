import { useMemo, useState } from 'react'
import { Navigate, useNavigate } from 'react-router-dom'
import { isComplete, useStore } from '../store'
import { Button, Card, Chip, LinkButton, Screen, Why } from '../components/ui'
import { DAY_NAMES, dayTitle, busyDaysFrom, effectiveTrainingDays, hasSports } from '../lib/plan'
import { addDays, logsInWeek, planWeek, weekKey, weeklyKcalAdjust } from '../lib/week'
import { calorieTarget, proteinTarget } from '../lib/nutrition'
import { greet } from '../lib/name'
import { customSchedule } from '../lib/plandraft'
import { TimeBanner } from '../components/TimeBanner'
import { defaultTimes, nextWeekOverride, splitTotal, totalOf } from '../lib/timeset'

/** Sunday check-in: sports days for the coming week, then rebuild next week's workouts around them. */
export default function Checkin() {
  const nav = useNavigate()
  const { profile, logs, weeks, saveWeek, setTimeOverride, customPlan } = useStore()
  const [tsel, setTsel] = useState<number | 'usual'>('usual')
  const today = useMemo(() => new Date(), [])
  const thisKey = weekKey(today)
  const nextKey = weekKey(addDays(today, 7))
  const [picked, setPicked] = useState<number[]>(() => weeks[nextKey]?.sportsDays ?? weeks[thisKey]?.sportsDays ?? (isComplete(profile) ? busyDaysFrom(profile) : []))
  const sports = isComplete(profile) && hasSports(profile)
  const asksTime = !!profile.checkTimes
  if (!isComplete(profile) || (!sports && !asksTime)) return <Navigate to="/plan" replace />
  const p = profile
  const usual = defaultTimes(p)
  const suggested = tsel === 'usual' ? usual : splitTotal(tsel)

  const lastWeekLogs = logsInWeek(logs, thisKey)
  const adj = weeklyKcalAdjust(lastWeekLogs)
  const eff = effectiveTrainingDays(p)
  const kcal = calorieTarget({ sex: p.sex, kg: p.weightKg, cm: p.heightCm, age: p.age, days: eff, goal: p.goal })
  const protein = proteinTarget(p.weightKg, p.goal).grams
  const preview = planWeek({ profile: p, key: nextKey, baseKcal: kcal, baseProtein: protein, sportsDays: picked, logs: [], kcalAdjust: adj.kcal, customDays: customSchedule(customPlan) })
  const toggle = (d: number) => setPicked((l) => (l.includes(d) ? l.filter((x) => x !== d) : [...l, d].sort((a, b) => a - b)))
  const accept = () => {
    if (sports) saveWeek(nextKey, { sportsDays: picked, kcalAdjust: adj.kcal, acceptedAt: Date.now() })
    if (asksTime && tsel !== 'usual') setTimeOverride(nextWeekOverride(suggested, today))
    nav('/plan')
  }
  const spent = lastWeekLogs.filter((l) => l.feel === 'spent').length

  return (
    <Screen title={`${greet(p.name)}, let's plan next week`} kicker="Sunday check-in">
      {sports && <Card>
        <h2 className="text-lg font-bold leading-snug">Last week</h2>
        <p className="mt-1 text-sm text-muted">
          {lastWeekLogs.length === 0 ? 'You did not log any sport.' : `You logged ${lastWeekLogs.length} ${lastWeekLogs.length === 1 ? 'session' : 'sessions'}, ${spent} felt Spent.`}
        </p>
        <Why>{adj.why}</Why>
      </Card>}

      <TimeBanner compact />
      {asksTime && (
        <Card>
          <h2 className="text-lg font-bold leading-snug">How much time do you have for workouts next week?</h2>
          <div className="mt-3 flex flex-wrap gap-2" role="group" aria-label="Time next week">
            <Chip on={tsel === 'usual'} onClick={() => setTsel('usual')}>My usual ({totalOf(usual)} min)</Chip>
            {[30, 45, 60, 75, 90, 120].map((n) => <Chip key={n} on={tsel === n} onClick={() => setTsel(n)}>{n} min</Chip>)}
          </div>
          <p className="mt-3 text-sm font-semibold" aria-live="polite">Warm-up {suggested.warmup} · workout {suggested.workout} · cool-down {suggested.cooldown} min</p>
          <Why>We split your total into a warm-up, workout and cool-down. Smaller exercises drop first if time is short, and the big lifts stay. Picking your usual times keeps things as they are.</Why>
        </Card>
      )}

      {sports && <>
      <Card>
        <h2 className="text-lg font-bold leading-snug">How many sports days do you have this coming week, and which days?</h2>
        <div className="mt-3 grid grid-cols-4 gap-2" role="group" aria-label="Sports days next week">
          {DAY_NAMES.map((n, d) => <Chip key={n} on={picked.includes(d)} onClick={() => toggle(d)} className="min-h-12 px-0!">{n}</Chip>)}
        </div>
        <p className="mt-3 font-semibold" aria-live="polite">{picked.length === 0 ? 'No sports days' : `${picked.length} sports ${picked.length === 1 ? 'day' : 'days'}: ${picked.map((d) => DAY_NAMES[d]).join(', ')}`}</p>
      </Card>

      <Card>
        <h2 className="text-lg font-bold leading-snug">Your workouts next week</h2>
        <ul className="mt-2 divide-y divide-line">
          {preview.days.map((d) => (
            <li key={d.name} className="flex min-h-11 items-center justify-between">
              <span className="font-medium">{d.name}</span>
              <span className="text-right">
                <span className={d.focus === 'Rest' ? 'text-muted' : 'font-semibold text-accent'}>{dayTitle(d)}{d.light ? ' (light)' : ''}</span>
                {d.busy && <span className="block text-xs text-muted">sports day</span>}
              </span>
            </li>
          ))}
        </ul>
        <p className="mt-2 text-sm text-muted">{preview.days[0].kcal.toLocaleString()} kcal and {protein} g protein a day.</p>
        <Why>Lifting days avoid your sports days and back-to-back lifting where we can. {adj.why}</Why>
      </Card>

      </>}

      <Button size="lg" block onClick={accept}>{sports ? 'Use this plan for next week' : 'Save for next week'}</Button>
      <LinkButton to="/plan" variant="ghost" block>Not now</LinkButton>
    </Screen>
  )
}
