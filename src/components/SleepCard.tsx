import { useState } from 'react'
import { clock, minsOf } from '../lib/dayline'
import { isBadDay, type DayCheck } from '../lib/daycheck'
import { DEFAULT_REMIND } from '../lib/reminders'
import { bedtimeFor, exactText, hhmm, hoursText, shortHours, needFor, needText, sleepWeek, sleepWord, tipFor, realTimes, type NightLog } from '../lib/sleep'
import { STEP } from '../lib/simple'
import { averageIn, lastSeries, periodAt, type Period } from '../lib/spans'
import { shortDate } from '../lib/timeset'
import { toast } from '../lib/toast'
import type { Profile } from '../lib/types'
import { addDays, parseYmd, ymd } from '../lib/week'
import { useStore } from '../store'
import { trackerOn } from '../lib/tracker'
import NightTimes from './NightTimes'
import TrackedNight from './TrackedNight'
import HoursPicker from './HoursPicker'
import Spans from './Spans'
import TrendChart from './TrendChart'
import { Button, Card, LinkButton, Why } from './ui'

const TOP = 12 // hours at the top of the chart

/** Night by night in a month, week by week in a year and month by month in the total, next to what they need. */
function SleepLine({ slept, x, today, need }: { slept: Record<string, number>; x: Period; today: string; need: number }) {
  const by = x.span === 'month' ? undefined : x.span === 'year' ? ('week' as const) : ('month' as const)
  const list: { date: string; h: number }[] = []
  if (!by) for (const d of Object.keys(slept).sort()) { if (d >= x.from && d <= x.to) list.push({ date: d, h: slept[d] }) }
  if (by) for (let d = x.from; d <= x.to && d <= today;) {
    const q = periodAt(by, d, d), h = averageIn(slept, q)
    if (h !== undefined) list.push({ date: q.from < x.from ? x.from : q.from, h })
    d = ymd(addDays(parseYmd(q.to), 1))
  }
  if (list.length < 2) return <p className="text-center text-sm text-muted">The line starts with 2 {by ? `${by}s` : 'nights'} in this time.</p>
  return <TrendChart points={list.map((o) => ({ t: parseYmd(o.date).getTime(), date: o.date, line: o.h, plan: need }))} period={x} unit="hours" lineName={by ? `Average of the ${by}` : 'Hours slept'} planName="What you need" height={170} label={`Hours of sleep, ${x.days}`} />
}

/** The last 7 nights, and when to go to bed. */
export default function SleepCard({ p }: { p: Profile }) {
  const { checks, setCheck, tracker, planner, setPlanner, sessions, dropDraft } = useStore()
  const today = ymd(new Date()), week = sleepWeek(checks, today, p.age), need = needFor(p.age).min
  const slept = Object.fromEntries(Object.entries(checks).flatMap(([d, c]) => (c.hours === undefined ? [] : [[d, c.hours]])))
  const [day, setDay] = useState<string>()
  const times = { ...DEFAULT_REMIND, ...planner.times }, bed = bedtimeFor(times.wake, p.age)
  const setTime = (t: Partial<typeof times>) => setPlanner((x) => ({ times: { ...x.times, ...t } }))
  const real = realTimes(checks, today, times.wake, p.age)
  const save = (next: DayCheck) => {
    if (!day) return
    if (day === today && sessions[today]?.trimmed && isBadDay(checks[day], p.age) !== isBadDay(next, p.age)) dropDraft(today)
    setCheck(day, next)
  }
  const bars = (nights: NightLog[]) => (
    <>
      <div className="relative mt-4 h-32">
        <div aria-hidden className="absolute inset-x-0 border-t-2 border-dashed border-muted" style={{ bottom: `${(need / TOP) * 100}%` }} />
        <ul className="grid h-full grid-cols-7 gap-1.5">
          {nights.map((x) => (
            <li key={x.date} className="h-full">
              <button disabled={x.date > today} aria-pressed={day === x.date} aria-label={`${shortDate(x.date)}: ${x.hours === undefined ? 'not filled in' : hoursText(x.hours)}`} onClick={() => setDay(day === x.date ? undefined : x.date)} className="flex h-full w-full flex-col justify-end">
                <span aria-hidden className={`relative block w-full rounded-t-md ${x.hours === undefined ? 'border border-dashed border-line' : x.hours >= need ? 'bg-accent' : 'bg-muted'} ${day === x.date ? 'ring-2 ring-text' : ''}`} style={{ height: `${Math.max(4, (Math.min(TOP, x.hours ?? 0) / TOP) * 100)}%` }} />
              </button>
            </li>
          ))}
        </ul>
      </div>
      <div aria-hidden className="mt-1 grid grid-cols-7 gap-1.5 text-center text-xs text-muted">{nights.map((x) => <span key={x.date}>{parseYmd(x.date).toLocaleDateString('en-US', { weekday: 'narrow' })}<span className="block font-semibold text-text">{x.hours === undefined ? '·' : shortHours(x.hours)}</span></span>)}</div>
      <p className="mt-2 text-xs text-muted">The dashed line is {need} hours. {day ? '' : 'Tap a day to fill it in or fix it.'}</p>
      {day && nights.some((x) => x.date === day) && <div className="mt-3 rounded-2xl bg-surface2 p-3"><p className="font-semibold">The night before {shortDate(day)}</p><TrackedNight date={day} c={checks[day]} onChange={save} /><NightTimes date={day} c={checks[day]} onChange={save} /><p id="sleep-day" className="mt-3 text-sm font-semibold">Hours slept</p><HoursPicker labelledBy="sleep-day" value={checks[day]?.hours} onChange={(hours) => save({ ...checks[day], hours })} />{checks[day]?.hours !== undefined && <Button size="sm" block className="mt-3" onClick={() => { setDay(undefined); toast('Night saved.') }}>Done</Button>}</div>}
    </>
  )
  /** The average of this time in hours, and whether that is good for their age. */
  const judge = (x: Period) => {
    const nights = Object.keys(slept).filter((d) => d >= x.from && d <= x.to && d <= today).length, w = sleepWord(averageIn(slept, x), nights, p.age)
    return w ? <div className={`mb-3 rounded-2xl border p-3 text-sm ${w.good ? 'border-accent bg-accent/10' : 'border-line bg-surface2'}`}><p className="text-base font-extrabold">{w.word}</p><p className="mt-0.5">{w.text}</p></div>
      : <p className="mb-3 rounded-2xl bg-surface2 p-3 text-sm">{nights ? `${3 - nights} more ${nights === 2 ? 'night' : 'nights'} in this time and we can tell you if your sleep is good.` : 'Fill in your hours, and we tell you if your sleep is good for your age.'}</p>
  }
  return (
    <Card help="sleep">
      <h2 className="font-bold">Your sleep</h2>
      {STEP.spans ? <div className="mt-3"><Spans series={lastSeries(slept)} average={slept} start="week" back={ymd(addDays(parseYmd(today), -7))} today={today} name="Sleep" unit="hours" round={(h) => Math.round(h * 60) / 60} show={shortHours} say={exactText}>{(x) => <>{judge(x)}{x.span === 'week' ? bars(Array.from({ length: 7 }, (_, k) => { const date = ymd(addDays(parseYmd(x.from), k)); return { date, hours: slept[date] } })) : <SleepLine slept={slept} x={x} today={today} need={need} />}</>}</Spans></div> : <>
      {week.average !== undefined && <p className="mt-1 text-2xl font-extrabold">{exactText(week.average)} <span className="text-sm font-normal text-muted">a night this week</span></p>}
      <p className="mt-1 text-sm">{week.text}</p>
      {bars(week.nights)}
      </>}

      <LinkButton to="/tracker" size="sm" className="mt-3">{tracker?.out && trackerOn() ? 'Connect my watch again' : 'Sleep and heart rate, day by day'}</LinkButton>

      <h3 className="mt-5 font-semibold">Your bedtime</h3>
      <dl className="mt-2 grid grid-cols-2 gap-2 text-sm">
        <div className="rounded-2xl bg-surface2 p-3"><dt className="text-muted">Best for you</dt><dd className="text-lg font-extrabold">{clock(real?.goal ?? bed)}</dd></div>
        <div className="rounded-2xl bg-surface2 p-3"><dt className="text-muted">What you really do</dt><dd className="text-lg font-extrabold">{real ? clock(real.bed) : 'Not known yet'}</dd></div>
      </dl>
      {real ? <><p className="mt-2 text-sm">In your last {real.nights} nights you got up around <b>{clock(real.up)}</b>. {real.text}</p>{real.tonight !== undefined && <p className="mt-2 text-sm">Try <b className="text-base">{clock(real.tonight)}</b> tonight.</p>}</>
        : <p className="mt-2 text-sm text-muted">Fill in when you went to bed and got up for 3 nights. Then we compare it with what you need.</p>}
      {real?.wake !== undefined && <Button size="sm" variant="secondary" className="mt-2" onClick={() => { setTime({ wake: hhmm(real.wake!) }); toast(`Wake time set to ${clock(real.wake!)}.`) }}>Use {clock(real.wake)} as my wake time</Button>}
      <p className="mt-3 text-sm">Bed at <b>{clock(minsOf(times.sleep))}</b>, up at <b>{clock(minsOf(times.wake))}</b>.</p>
      <LinkButton to="/sleep" variant="primary" size="sm" className="mt-2">{planner.starts?.length ? 'My sleep schedule' : 'Plan my sleep schedule'}</LinkButton>
      <p className="mt-4 rounded-2xl bg-surface2 p-3 text-sm"><b>Tonight:</b> {tipFor(p.age, today)}</p>
      {week.often && <p className="mt-3 text-sm">You have had many short nights lately. If you have trouble sleeping, a doctor can help.</p>}
      <Why>People your age need {needText(p.age)} a night. Your muscles repair while you sleep, and in studies athletes who slept more performed better.</Why>
    </Card>
  )
}
