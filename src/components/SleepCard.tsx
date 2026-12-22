import { useState } from 'react'
import { clock, minsOf } from '../lib/dayline'
import { isBadDay } from '../lib/daycheck'
import { isTime } from '../lib/freetime'
import { DEFAULT_REMIND, kindsFor, normalizeMethods } from '../lib/reminders'
import { bedtimeFor, hhmm, hoursText, needFor, needText, sleepWeek, tipFor } from '../lib/sleep'
import { shortDate } from '../lib/timeset'
import type { Profile } from '../lib/types'
import { parseYmd, ymd } from '../lib/week'
import { useStore } from '../store'
import HoursPicker from './HoursPicker'
import { Button, Card, inputCls, Why } from './ui'

const TOP = 12 // hours at the top of the chart

/** The last 7 nights, and when to go to bed. */
export default function SleepCard({ p }: { p: Profile }) {
  const { checks, setCheck, planner, setPlanner, sessions, dropDraft } = useStore()
  const today = ymd(new Date()), week = sleepWeek(checks, today, p.age), need = needFor(p.age).min
  const [day, setDay] = useState<string>()
  const times = { ...DEFAULT_REMIND, ...planner.times }, bed = bedtimeFor(times.wake, p.age), mine = minsOf(times.sleep) === bed
  const on = planner.times?.on ?? kindsFor(p.remindCount), reminded = on.includes('bed')
  const methods = normalizeMethods(p.remindMethods), off = !methods.length || methods.includes('off')
  const setTime = (t: Partial<typeof times>) => setPlanner((x) => ({ times: { ...x.times, ...t } }))
  const save = (hours: number) => {
    if (!day) return
    const next = { ...checks[day], hours }
    if (day === today && sessions[today]?.trimmed && isBadDay(checks[day], p.age) !== isBadDay(next, p.age)) dropDraft(today)
    setCheck(day, next)
  }
  return (
    <Card help="sleep">
      <h2 className="font-bold">Your sleep</h2>
      {week.average !== undefined && <p className="mt-1 text-2xl font-extrabold">{Math.round(week.average * 10) / 10} hours <span className="text-sm font-normal text-muted">a night this week</span></p>}
      <p className="mt-1 text-sm">{week.text}</p>
      <div className="relative mt-4 h-32">
        <div aria-hidden className="absolute inset-x-0 border-t-2 border-dashed border-muted" style={{ bottom: `${(need / TOP) * 100}%` }} />
        <ul className="grid h-full grid-cols-7 gap-1.5">
          {week.nights.map((x) => (
            <li key={x.date} className="h-full">
              <button aria-pressed={day === x.date} aria-label={`${shortDate(x.date)}: ${x.hours === undefined ? 'not filled in' : hoursText(x.hours)}`} onClick={() => setDay(day === x.date ? undefined : x.date)} className="flex h-full w-full flex-col justify-end">
                <span aria-hidden className={`relative block w-full rounded-t-md ${x.hours === undefined ? 'border border-dashed border-line' : x.hours >= need ? 'bg-accent' : 'bg-muted'} ${day === x.date ? 'ring-2 ring-text' : ''}`} style={{ height: `${Math.max(4, (Math.min(TOP, x.hours ?? 0) / TOP) * 100)}%` }} />
              </button>
            </li>
          ))}
        </ul>
      </div>
      <div aria-hidden className="mt-1 grid grid-cols-7 gap-1.5 text-center text-xs text-muted">{week.nights.map((x) => <span key={x.date}>{parseYmd(x.date).toLocaleDateString('en-US', { weekday: 'narrow' })}<span className="block font-semibold text-text">{x.hours ?? '·'}</span></span>)}</div>
      <p className="mt-2 text-xs text-muted">The dashed line is {need} hours. {day ? '' : 'Tap a day to fill it in or fix it.'}</p>
      {day && <div className="mt-3 rounded-2xl bg-surface2 p-3"><p id="sleep-day" className="text-sm font-semibold">Hours slept, woke up on {shortDate(day)}</p><HoursPicker labelledBy="sleep-day" age={p.age} value={checks[day]?.hours} onChange={save} /></div>}

      <h3 className="mt-5 font-semibold">Your bedtime</h3>
      <label className="mt-2 block text-sm text-muted">I wake up at<input type="time" className={`${inputCls} mt-1`} value={times.wake} onChange={(e) => { if (isTime(e.target.value)) setTime({ wake: e.target.value }) }} /></label>
      <p className="mt-3 text-sm">Be in bed by <b className="text-base">{clock(bed)}</b> to get enough sleep.</p>
      <div className="mt-2 flex flex-wrap gap-2">
        {!mine && <Button size="sm" onClick={() => setTime({ sleep: hhmm(bed) })}>Make this my bedtime</Button>}
        <Button size="sm" variant="secondary" icon="bell" aria-pressed={reminded} onClick={() => setTime({ on: reminded ? on.filter((k) => k !== 'bed') : [...on, 'bed'] })}>{reminded ? 'Bedtime reminder is on' : 'Remind me 30 minutes before'}</Button>
      </div>
      {!mine && <p className="mt-2 text-xs text-muted">Your bedtime in the app is {clock(minsOf(times.sleep))} now. It also sets when your last meal is planned.</p>}
      {reminded && off && <p className="mt-2 text-sm">Your reminders are off. Switch them on under More, then Reminders.</p>}
      <p className="mt-4 rounded-2xl bg-surface2 p-3 text-sm"><b>Tonight:</b> {tipFor(p.age, today)}</p>
      {week.often && <p className="mt-3 text-sm">You have had many short nights lately. If you have trouble sleeping, a doctor can help.</p>}
      <Why>People your age need {needText(p.age)} a night. Your muscles repair while you sleep, and in studies athletes who slept more performed better.</Why>
    </Card>
  )
}
