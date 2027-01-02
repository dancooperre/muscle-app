import { isWorkoutLog, weekCount } from '../lib/history'
import { useMemo, useState } from 'react'
import { Navigate, useNavigate, useSearchParams } from 'react-router-dom'
import { isComplete, useStore } from '../store'
import { Button, Card, Chip, LinkButton, Screen, Why } from '../components/ui'
import { holidaysOff } from '../lib/holidays'
import RestDaysPicker, { restFrom, startPick } from '../components/RestDaysPicker'
import { ALL_DAYS } from '../components/DayChips'
import { addDays, logsInWeek, parseYmd, planWeek, weekKey, weekdayIndex, weeklyKcalAdjust, type DayPlan } from '../lib/week'
import { weekArgs } from '../lib/weekargs'
import { isDeloadWeek, programWeek } from '../lib/program'
import { greet } from '../lib/name'
import { weekDays } from '../lib/daytarget'
import { onTarget, weekOf } from '../lib/fuel'
import { isMinor } from '../lib/shakes'
import type { DaySlot } from '../lib/freetime'
import type { Profile } from '../lib/types'
import { toast } from '../lib/toast'
import { useWeekSync } from '../lib/useWeekSync'
import YearlyCheck from '../components/YearlyCheck'
import { DoubleOffer } from '../components/AnotherWorkout'
import LevelOffer from '../components/LevelOffer'
import MoneyCheck from '../components/MoneyCheck'
import WeekTimes from '../components/WeekTimes'
import WeightCheck from '../components/WeightCheck'
import { TimeBanner } from '../components/TimeBanner'
import { defaultTimes, nextWeekOverride, shortDate, splitTotal, totalOf } from '../lib/timeset'
import { ymd } from '../lib/week'
import { flows, hasMenu, menuDates, menuOf } from '../lib/menu'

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
  // holidays are off until they tap the day
  const [parties] = useState(() => holidaysOff(key, store.planner.holidays)), open = (d: number) => !parties.includes(d)
  const always = profile.availableDays?.length ? profile.availableDays : ALL_DAYS, usual = always.filter(open)
  const [pick, setPick] = useState(() => { const x = startPick(weeks[key]?.rest, profile.availableDays); return { ...x, available: x.available.filter(open) } })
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
  const input = { ...args, profile: p, baseKcal: 0, baseProtein: 0, deload: isDeloadWeek(weekNo), weekNo, holidays: parties.filter((d) => !pick.available.includes(d)) }
  // a change in the middle of the week never touches the days before today, or a workout already started today
  const from = thisWeek ? weekdayIndex(today) + (args.doneDates?.includes(ymd(today)) ? 1 : 0) : 0
  const current = weeks[key]?.rest
  const spent = lastWeekLogs.filter((l) => l.feel === 'spent').length

  // last week in numbers, for everyone
  const past = weekDays(store, p, thisKey, ymd(today)).days, planned = past.filter((d) => d.focus !== 'Rest'), date = ymd(today)
  const trained = weekCount(store, thisKey), others = lastWeekLogs.filter((l) => l.activity && !isWorkoutLog(l)).length
  const fuelDays = weekOf(store.food, date, (d) => past.find((x) => x.date === d) ?? past[0]).slice(-1 - weekdayIndex(today))
  const next = pick.available.length ? planWeek({ ...input, rest: restFrom(input, pick, from, current) }).days : []

  const accept = (slots: Record<string, DaySlot> = {}) => {
    const rest = restFrom(input, pick, from, current)
    const kcal = thisWeek ? weeks[key]?.kcalAdjust ?? weeklyKcalAdjust(logsInWeek(logs, weekKey(addDays(today, -7)))).kcal : adj.kcal
    if (pick.usual) setAnswer('availableDays', ALL_DAYS.filter((d) => pick.available.includes(d) || (!open(d) && always.includes(d)))) // first, because new usual days clear the days off picked before
    const back = parties.filter((d) => pick.available.includes(d)).map((d) => ymd(addDays(parseYmd(key), d)))
    if (back.length) store.setPlanner((x) => ({ holidays: { ...x.holidays, train: [...(x.holidays?.train ?? []), ...back] } }))
    saveWeek(key, { kcalAdjust: kcal, acceptedAt: Date.now(), rest })
    if (Object.keys(slots).length) store.setPlanner((x) => ({ slots: { ...x.slots, ...Object.fromEntries(Object.entries(slots).map(([d, v]) => [d, { ...v, ...(x.slots[d]?.eventId ? { eventId: x.slots[d].eventId, synced: x.slots[d].synced } : {}) }])) } }))
    if (asksTime && tsel !== 'usual') setTimeOverride(nextWeekOverride(suggested, today))
    // after the workouts come the meals, unless that week is planned already or they do not want the question
    const menu = menuOf(store.food)
    nav(!thisWeek && !menu.off && !flows(menu, menuDates(ymd(today), true)[0]) && !hasMenu(menu, menuDates(ymd(today), true)) ? '/ahead?week=next&from=check' : '/plan')
  }

  return (
    <Screen title={thisWeek ? 'Change my days' : `${greet(p.name)}, let's plan next week`} kicker={thisWeek ? 'This week' : 'Sunday check-in'}>
      {!thisWeek && <Card>
        <h2 className="text-lg font-bold leading-snug">This past week</h2>
        <ul className="mt-2 space-y-1.5 text-sm">
          <li><b>{trained} of {planned.length}</b> {planned.length === 1 ? 'workout' : 'workouts'} done{trained >= planned.length && planned.length ? '. Great week!' : '.'}</li>
          {!isMinor(p) && fuelDays.some((d) => d.logged) && <li>{onTarget(fuelDays).replace('This week: ', 'Food: ')}</li>}
          {(others > 0 || spent > 0) && <li>{[...(others ? [`${others} other ${others === 1 ? 'activity' : 'activities'} logged`] : []), ...(spent ? [`${spent} felt Spent`] : [])].join(', ')}.</li>}
        </ul>
        {lastWeekLogs.length > 0 && <Why>{adj.why}</Why>}
      </Card>}

      {!thisWeek && <YearlyCheck />}
      {!thisWeek && <WeightCheck p={p} />}

      {!thisWeek && <MoneyCheck p={p} />}
      {!thisWeek && <LevelOffer p={p} />}
      {!thisWeek && <DoubleOffer p={p} />}
      <TimeBanner compact />
      <RestDaysPicker input={input} pick={pick} onPick={setPick} usual={usual} from={from} current={current} parties={parties}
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

      {thisWeek
        ? <UseThisWeek p={p} days={() => planWeek({ ...input, rest: restFrom(input, pick, from, current) }).days.filter((d) => d.day >= from)} disabled={pick.available.length === 0} onAccept={() => accept()} />
        : <WeekTimes p={p} days={next} full={totalOf(suggested)} disabled={pick.available.length === 0} onAccept={accept} />}
      <LinkButton to="/plan" variant="ghost" block>Not now</LinkButton>
    </Screen>
  )
}

/** Changed days go to Google Calendar too, when they asked for that. The plan is saved either way. */
function UseThisWeek({ p, days, disabled, onAccept }: { p: Profile; days: () => DayPlan[]; disabled: boolean; onAccept: () => void }) {
  const cal = useWeekSync(p)
  const accept = async () => {
    const ok = !(cal.auto && cal.google) || (await cal.sync(days()))
    onAccept()
    if (!ok) toast('Your days are saved, but Google Calendar is not updated yet. Tap Try again on Plan, under your week.')
  }
  return <Button size="lg" block disabled={disabled || cal.working} onClick={() => void accept()}>{cal.working ? 'One moment' : 'Use this week'}</Button>
}
