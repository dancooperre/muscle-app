import { useState } from 'react'
import { clock, minsOf } from '../lib/dayline'
import { isBadDay, type DayCheck } from '../lib/daycheck'
import { isTime } from '../lib/freetime'
import { DEFAULT_REMIND, kindsFor, normalizeMethods } from '../lib/reminders'
import { bedtimeFor, bedtimesFor, hhmm, hoursBetween, hoursText, needFor, needText, sleepWeek, tipFor, realTimes, WAKE_CHOICES } from '../lib/sleep'
import { shortDate } from '../lib/timeset'
import { toast } from '../lib/toast'
import type { Profile } from '../lib/types'
import { parseYmd, ymd } from '../lib/week'
import { useStore } from '../store'
import NightTimes from './NightTimes'
import HoursPicker from './HoursPicker'
import { Button, Card, Chip, inputCls, Why } from './ui'

const TOP = 12 // hours at the top of the chart
const grid = 'grid grid-cols-[repeat(auto-fill,minmax(5rem,1fr))] gap-1.5'

/** The last 7 nights, and when to go to bed. */
export default function SleepCard({ p }: { p: Profile }) {
  const { checks, setCheck, planner, setPlanner, sessions, dropDraft } = useStore()
  const today = ymd(new Date()), week = sleepWeek(checks, today, p.age), need = needFor(p.age).min
  const [day, setDay] = useState<string>()
  const times = { ...DEFAULT_REMIND, ...planner.times }, bed = bedtimeFor(times.wake, p.age), choices = bedtimesFor(times.wake, p.age), night = hoursBetween(times.sleep, times.wake)
  const on = planner.times?.on ?? kindsFor(p.remindCount), reminded = on.includes('bed')
  const methods = normalizeMethods(p.remindMethods), off = !methods.length || methods.includes('off')
  const setTime = (t: Partial<typeof times>) => setPlanner((x) => ({ times: { ...x.times, ...t } }))
  const any = (label: string, k: 'wake' | 'sleep') => <label className="mt-2 block text-sm text-muted">{label}<input type="time" className={`${inputCls} mt-1`} value={times[k]} onChange={(e) => { if (isTime(e.target.value)) setTime({ [k]: e.target.value }) }} /></label>
  const real = realTimes(checks, today, times.wake, p.age)
  const save = (next: DayCheck) => {
    if (!day) return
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
      {day && <div className="mt-3 rounded-2xl bg-surface2 p-3"><p className="font-semibold">The night before {shortDate(day)}</p><NightTimes date={day} c={checks[day]} onChange={save} /><p id="sleep-day" className="mt-3 text-sm font-semibold">Hours slept</p><HoursPicker labelledBy="sleep-day" value={checks[day]?.hours} onChange={(hours) => save({ ...checks[day], hours })} />{checks[day]?.hours !== undefined && <Button size="sm" block className="mt-3" onClick={() => { setDay(undefined); toast('Night saved.') }}>Done</Button>}</div>}

      <h3 className="mt-5 font-semibold">Your bedtime</h3>
      <dl className="mt-2 grid grid-cols-2 gap-2 text-sm">
        <div className="rounded-2xl bg-surface2 p-3"><dt className="text-muted">Best for you</dt><dd className="text-lg font-extrabold">{clock(real?.goal ?? bed)}</dd></div>
        <div className="rounded-2xl bg-surface2 p-3"><dt className="text-muted">What you really do</dt><dd className="text-lg font-extrabold">{real ? clock(real.bed) : 'Not known yet'}</dd></div>
      </dl>
      {real ? <><p className="mt-2 text-sm">In your last {real.nights} nights you got up around <b>{clock(real.up)}</b>. {real.text}</p>{real.tonight !== undefined && <p className="mt-2 text-sm">Try <b className="text-base">{clock(real.tonight)}</b> tonight.</p>}</>
        : <p className="mt-2 text-sm text-muted">Fill in when you went to bed and got up for 3 nights. Then we compare it with what you need.</p>}
      {real?.wake !== undefined && <Button size="sm" variant="secondary" className="mt-2" onClick={() => { setTime({ wake: hhmm(real.wake!) }); toast(`Wake time set to ${clock(real.wake!)}.`) }}>Use {clock(real.wake)} as my wake time</Button>}
      <h4 id="sleep-wake" className="mt-4 text-sm font-semibold">When do you want to wake up?</h4>
      <div role="group" aria-labelledby="sleep-wake" className={`mt-1.5 ${grid}`}>{WAKE_CHOICES.map((t) => <Chip key={t} className="px-1!" on={times.wake === t} onClick={() => setTime({ wake: t })}>{clock(minsOf(t))}</Chip>)}</div>
      {any('Or another wake time', 'wake')}
      <h4 id="sleep-bed" className="mt-4 text-sm font-semibold">Pick a bedtime</h4>
      <p className="text-sm text-muted">Each one gives you enough sleep to get up at {clock(minsOf(times.wake))}.</p>
      <div role="group" aria-labelledby="sleep-bed" className={`mt-1.5 ${grid}`}>{choices.map((x) => <Chip key={x.hours} className="px-1! py-1.5" on={minsOf(times.sleep) === x.bed} onClick={() => setTime({ sleep: hhmm(x.bed) })}>{clock(x.bed)}<span className="block text-xs font-normal">{hoursText(x.hours)}</span>{x.best && <span className="block text-xs">Best for you</span>}</Chip>)}</div>
      {any('Or another bedtime', 'sleep')}
      <p className="mt-2 text-sm">Bed at <b>{clock(minsOf(times.sleep))}</b>, up at <b>{clock(minsOf(times.wake))}</b>{night === undefined ? '. That does not look right. Check AM and PM.' : `: about ${hoursText(night)} of sleep.${night < need ? ` That is less than the ${need} hours you need.` : ''}`}</p>
      <p className="mt-1 text-xs text-muted">Your meals are planned between these times.</p>
      <div className="mt-2 flex flex-wrap gap-2">
        <Button size="sm" variant="secondary" icon="bell" aria-pressed={reminded} onClick={() => setTime({ on: reminded ? on.filter((k) => k !== 'bed') : [...on, 'bed'] })}>{reminded ? 'Bedtime reminder is on' : 'Remind me 30 minutes before'}</Button>
      </div>
      {reminded && off && <p className="mt-2 text-sm">Your reminders are off. Switch them on under More, then Reminders.</p>}
      <p className="mt-4 rounded-2xl bg-surface2 p-3 text-sm"><b>Tonight:</b> {tipFor(p.age, today)}</p>
      {week.often && <p className="mt-3 text-sm">You have had many short nights lately. If you have trouble sleeping, a doctor can help.</p>}
      <Why>People your age need {needText(p.age)} a night. Your muscles repair while you sleep, and in studies athletes who slept more performed better.</Why>
    </Card>
  )
}
