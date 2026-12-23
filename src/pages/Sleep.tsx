import { useEffect } from 'react'
import { Navigate } from 'react-router-dom'
import SleepStarts from '../components/SleepStarts'
import { Button, Card, Chip, inputCls, LinkButton, Screen, Why } from '../components/ui'
import { clock, minsOf } from '../lib/dayline'
import { isTime } from '../lib/freetime'
import { getGoogleToken, loadGis } from '../lib/google'
import { kindsFor, normalizeMethods, type ReminderTimes } from '../lib/reminders'
import { isMinor } from '../lib/shakes'
import { bedtimesFor, hhmm, hoursBetween, hoursText, needFor, needText, WAKE_CHOICES } from '../lib/sleep'
import { comingNight, nightsFor, nightTip, steadyText, usualNeed, type Night } from '../lib/sleepplan'
import { shortDate } from '../lib/timeset'
import { toast } from '../lib/toast'
import type { Profile } from '../lib/types'
import { useCalendar } from '../lib/useCalendar'
import { useSchedule } from '../lib/useSchedule'
import { addDays, parseYmd, ymd } from '../lib/week'
import { isComplete, useStore } from '../store'

const grid = 'grid grid-cols-[repeat(auto-fill,minmax(5rem,1fr))] gap-1.5'

/** When to go to bed and get up in the coming week, from what they must be on time for. */
export default function Sleep() {
  const p = useStore((s) => s.profile)
  return isComplete(p) ? <Schedule p={p} /> : <Navigate to="/quiz" replace />
}

function Schedule({ p }: { p: Profile }) {
  const { planner, setPlanner } = useStore(), cal = useCalendar(p), { times, sleep } = useSchedule(p)
  const now = new Date(), first = now.getHours() < 4 ? now : addDays(now, 1)
  const dates = Array.from({ length: 7 }, (_, k) => ymd(addDays(first, k))), nights = nightsFor({ ...sleep, dates, busy: cal.busy })
  const next = comingNight(nights, now)!, need = needFor(p.age).min, night = hoursBetween(times.sleep, times.wake), choices = bedtimesFor(times.wake, p.age)
  const on = planner.times?.on ?? kindsFor(p.remindCount), reminded = on.includes('bed')
  const methods = normalizeMethods(p.remindMethods), off = !methods.length || methods.includes('off')
  const setTime = (t: Partial<ReminderTimes>) => setPlanner((x) => ({ times: { ...x.times, ...t }, ...(t.on ? {} : { nights: undefined }) }))
  const any = (label: string, k: 'wake' | 'sleep') => <label className="mt-2 block text-sm text-muted">{label}<input type="time" className={`${inputCls} mt-1`} value={times[k]} onChange={(e) => { if (isTime(e.target.value)) setTime({ [k]: e.target.value }) }} /></label>
  const must = usualNeed(planner.starts), better = must !== undefined && must < minsOf(times.wake) - 15 ? must : undefined
  const found = cal.busy ? nights.filter((n) => n.cal) : [], unsaved = found.some((n) => planner.nights?.[n.date]?.bed !== n.bed || planner.nights[n.date].wake !== n.wake)
  useEffect(() => { if (!cal.google) return; loadGis().catch(() => {}); if (getGoogleToken() && !cal.busy) void cal.check() }, []) // eslint-disable-line react-hooks/exhaustive-deps
  const keep = () => {
    setPlanner((x) => ({ nights: { ...Object.fromEntries(Object.entries(x.nights ?? {}).filter(([d]) => !dates.includes(d))), ...Object.fromEntries(found.map((n) => [n.date, { bed: n.bed, wake: n.wake }])) } }))
    toast('Saved. Your bedtime reminder follows these nights.')
  }
  return (
    <Screen title="Sleep schedule" subtitle="When to go to bed and get up" action={<LinkButton to="/progress" size="sm" icon="back">Progress</LinkButton>}>
      <Card tone="hero">
        <p className="text-sm text-muted">{next.day ? 'Your next sleep' : 'Tonight'}</p>
        <p className="mt-1 text-2xl font-extrabold">Bed at {time(next.bed)}, up at {time(next.wake)}</p>
        <p className="mt-1 text-sm">About {hoursText(next.hours)} of sleep.{next.why.length > 0 && ` ${next.why.join(' ')}`}</p>
        {nightTip(next) && <p className="mt-2 text-sm">{nightTip(next)}</p>}
        <Button size="sm" variant="secondary" icon="bell" className="mt-3" aria-pressed={reminded} onClick={() => setTime({ on: reminded ? on.filter((k) => k !== 'bed') : [...on, 'bed'] })}>{reminded ? 'Bedtime reminder is on' : 'Remind me 30 minutes before'}</Button>
        {reminded && off && <p className="mt-2 text-sm">Your reminders are off. Switch them on under More, then Reminders.</p>}
      </Card>

      <SleepStarts minor={isMinor(p)} />

      {cal.google && (
        <Card>
          <h2 className="font-bold">Early or late in your calendar?</h2>
          <p className="mt-1 text-sm text-muted">We look at when you are busy, so an early start or a late evening moves your bedtime. We never see what it is.</p>
          {cal.busy && <p className="mt-2 text-sm font-semibold">{found.length ? `${found.length} ${found.length === 1 ? 'night changes' : 'nights change'} because of your calendar.` : 'Nothing in your calendar changes your sleep this week.'}</p>}
          <div className="mt-3 flex flex-wrap gap-2">
            {found.length > 0 && unsaved && <Button size="sm" onClick={keep}>Keep these nights</Button>}
            <Button size="sm" variant="secondary" icon="calendar" disabled={cal.working} onClick={() => void cal.check()}>{cal.working ? 'One moment' : cal.busy ? 'Check again' : 'Check my Google Calendar'}</Button>
          </div>
          <p role="status" className="mt-2 text-sm text-muted">{cal.msg}</p>
        </Card>
      )}

      <Card>
        <h2 className="font-bold">Your next 7 nights</h2>
        <p className="mt-1 text-sm">{steadyText(nights)}</p>
        <ul className="mt-2 divide-y divide-line">{nights.map((n, i) => <Row key={n.date} n={n} before={nights[i - 1]} />)}</ul>
        <Why>People your age need {needText(p.age)} a night. Sleep experts advise the same bedtime and wake time every day, because your body clock runs on them. So we only move a day when something starts early or ends late, and on free days you get up at most {isMinor(p) ? '2 hours' : '1 hour'} later. We count 15 minutes to fall asleep.</Why>
      </Card>

      <Card>
        <h2 className="font-bold">Your normal night</h2>
        <p className="mt-1 text-sm text-muted">For days when nothing starts early or ends late.</p>
        {better !== undefined && <div className="mt-3 rounded-2xl bg-surface2 p-3 text-sm">You have to be up at {clock(better)} on most days. Getting up then every day makes it easier.<Button size="sm" className="mt-2" onClick={() => { setTime({ wake: hhmm(better), sleep: hhmm(bedtimesFor(hhmm(better), p.age).find((x) => x.best)!.bed) }); toast(`Your normal wake time is ${clock(better)} now.`) }}>Make {clock(better)} my wake time</Button></div>}
      <h3 id="sleep-wake" className="mt-4 text-sm font-semibold">When do you want to wake up?</h3>
      <div role="group" aria-labelledby="sleep-wake" className={`mt-1.5 ${grid}`}>{WAKE_CHOICES.map((t) => <Chip key={t} className="px-1!" on={times.wake === t} onClick={() => setTime({ wake: t })}>{clock(minsOf(t))}</Chip>)}</div>
      {any('Or another wake time', 'wake')}
      <h3 id="sleep-bed" className="mt-4 text-sm font-semibold">Pick a bedtime</h3>
      <p className="text-sm text-muted">Each one gives you enough sleep to get up at {clock(minsOf(times.wake))}.</p>
      <div role="group" aria-labelledby="sleep-bed" className={`mt-1.5 ${grid}`}>{choices.map((x) => <Chip key={x.hours} className="px-1! py-1.5" on={minsOf(times.sleep) === x.bed} onClick={() => setTime({ sleep: hhmm(x.bed) })}>{clock(x.bed)}<span className="block text-xs font-normal">{hoursText(x.hours)}</span>{x.best && <span className="block text-xs">Best for you</span>}</Chip>)}</div>
      {any('Or another bedtime', 'sleep')}
      <p className="mt-2 text-sm">Bed at <b>{clock(minsOf(times.sleep))}</b>, up at <b>{clock(minsOf(times.wake))}</b>{night === undefined ? '. That does not look right. Check AM and PM.' : `: about ${hoursText(night)} of sleep.${night < need ? ` That is less than the ${need} hours you need.` : ''}`}</p>
      <p className="mt-1 text-xs text-muted">Your meals are planned between these times.</p>
      </Card>
    </Screen>
  )
}

const time = (m: number) => clock((m + 1440) % 1440).replace(' ', '\u00a0')
function Row({ n, before }: { n: Night; before?: Night }) {
  const tip = nightTip(n, before)
  return (
    <li className="py-3">
      <p className="flex flex-wrap items-baseline justify-between gap-x-3"><span className="font-semibold">{parseYmd(n.date).toLocaleDateString('en-US', { weekday: 'long' })}, {shortDate(n.date)}</span><span className="text-sm">{hoursText(n.hours)}{n.short && <b className="text-danger"> (short)</b>}</span></p>
      <p className="text-sm">{n.day ? 'Sleep in the daytime:' : 'Bed at'} <b>{time(n.bed)}</b>{n.day ? '' : n.bed < 0 ? ' the evening before' : ''}, up at <b>{time(n.wake)}</b></p>
      {n.why.length > 0 && <p className="text-sm text-muted">{n.why.join(' ')}</p>}
      {tip && <p className="mt-1 text-sm">{tip}</p>}
    </li>
  )
}
