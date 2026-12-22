import { useMemo, useState } from 'react'
import { Navigate, useNavigate, useSearchParams } from 'react-router-dom'
import { isComplete, useStore } from '../store'
import { Button, Card, Chip, LinkButton, Screen, Why } from '../components/ui'
import RestDaysPicker, { restFrom, startPick } from '../components/RestDaysPicker'
import { ALL_DAYS } from '../components/DayChips'
import { addDays, logsInWeek, parseYmd, weekKey, weekdayIndex, weeklyKcalAdjust } from '../lib/week'
import { weekArgs } from '../lib/weekargs'
import { isDeloadWeek, programWeek } from '../lib/program'
import { greet } from '../lib/name'
import WeightCheck from '../components/WeightCheck'
import { TimeBanner } from '../components/TimeBanner'
import { defaultTimes, nextWeekOverride, shortDate, splitTotal, totalOf } from '../lib/timeset'
import { ymd } from '../lib/week'

/** Sunday check-in for everyone: which days they can train, and how much time they have. `?week=this` changes the current week. */
export default function Checkin() {
  const nav = useNavigate()
  const [params] = useSearchParams()
  const store = useStore()
  const { profile, logs, weeks, saveWeek, setTimeOverride, setAnswer, programStart } = store
  const today = useMemo(() => new Date(), [])
  const thisWeek = params.get('week') === 'this'
  const thisKey = weekKey(today)
  const key = thisWeek ? thisKey : weekKey(addDays(today, 7))
  const usual = profile.availableDays?.length ? profile.availableDays : ALL_DAYS
  const [pick, setPick] = useState(() => startPick(weeks[key]?.rest, profile.availableDays))
  const [tsel, setTsel] = useState<number | 'usual'>('usual')
  if (!isComplete(profile)) return <Navigate to="/plan" replace />
  const p = profile
  const asksTime = !!p.checkTimes && !thisWeek
  const times = defaultTimes(p)
  const suggested = tsel === 'usual' ? times : splitTotal(tsel)

  const lastWeekLogs = logsInWeek(logs, thisKey)
  const adj = weeklyKcalAdjust(lastWeekLogs)
  const weekNo = programWeek(programStart ?? thisKey, key)
  const args = weekArgs(store, key)
  const input = { ...args, profile: p, baseKcal: 0, baseProtein: 0, deload: isDeloadWeek(weekNo), weekNo }
  // a change in the middle of the week never touches the days before today, or a workout already started today
  const from = thisWeek ? weekdayIndex(today) + (args.doneDates?.includes(ymd(today)) ? 1 : 0) : 0
  const current = weeks[key]?.rest
  const spent = lastWeekLogs.filter((l) => l.feel === 'spent').length

  const accept = () => {
    const rest = restFrom(input, pick, from, current)
    const kcal = thisWeek ? weeks[key]?.kcalAdjust ?? weeklyKcalAdjust(logsInWeek(logs, weekKey(addDays(today, -7)))).kcal : adj.kcal
    saveWeek(key, { kcalAdjust: kcal, acceptedAt: Date.now(), rest })
    if (pick.usual) setAnswer('availableDays', pick.available)
    if (asksTime && tsel !== 'usual') setTimeOverride(nextWeekOverride(suggested, today))
    nav('/plan')
  }

  return (
    <Screen title={thisWeek ? 'Change my days' : `${greet(p.name)}, let's plan next week`} kicker={thisWeek ? 'This week' : 'Sunday check-in'}>
      {!thisWeek && lastWeekLogs.length > 0 && <Card>
        <h2 className="text-lg font-bold leading-snug">Last week</h2>
        <p className="mt-1 text-sm text-muted">You logged {lastWeekLogs.length} {lastWeekLogs.length === 1 ? 'activity' : 'activities'}, {spent} felt Spent.</p>
        <Why>{adj.why}</Why>
      </Card>}

      {!thisWeek && <WeightCheck p={p} />}

      <TimeBanner compact />
      <RestDaysPicker input={input} pick={pick} onPick={setPick} usual={usual} from={from} current={current}
        when={`${shortDate(key)} to ${shortDate(ymd(addDays(parseYmd(key), 6)))}`} />

      {asksTime && (
        <Card>
          <h2 className="text-lg font-bold leading-snug">How much time do you have for workouts next week?</h2>
          <div className="mt-3 flex flex-wrap gap-2" role="group" aria-label="Time next week">
            <Chip on={tsel === 'usual'} onClick={() => setTsel('usual')}>My usual ({totalOf(times)} min)</Chip>
            {[30, 45, 60, 75, 90, 120].map((n) => <Chip key={n} on={tsel === n} onClick={() => setTsel(n)}>{n} min</Chip>)}
          </div>
          <p className="mt-3 text-sm font-semibold" aria-live="polite">Warm-up {suggested.warmup} · workout {suggested.workout} · cool-down {suggested.cooldown} min</p>
          <Why>We split your total into a warm-up, workout and cool-down. Smaller exercises drop first if time is short, and the big lifts stay. Picking your usual times keeps things as they are.</Why>
        </Card>
      )}

      <Button size="lg" block disabled={pick.available.length === 0} onClick={accept}>{thisWeek ? 'Use this week' : 'Use this plan for next week'}</Button>
      <LinkButton to="/plan" variant="ghost" block>Not now</LinkButton>
    </Screen>
  )
}
