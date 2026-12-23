import { useEffect, useState } from 'react'
import { dayTitle } from '../lib/plan'
import { clashes, findSlots, isTime, proposeWeek, slotSpan, timeText, type DaySlot } from '../lib/freetime'
import { startOf, workoutEvents } from '../lib/reminders'
import type { Profile } from '../lib/types'
import { useCalendar } from '../lib/useCalendar'
import { getGoogleToken } from '../lib/google'
import { useStore } from '../store'
import { googleLink } from '../lib/ics'
import { toast } from '../lib/toast'
import { useSchedule } from '../lib/useSchedule'
import type { DayPlan } from '../lib/week'
import AutoCalendar from './AutoCalendar'
import TimeChips from './TimeChips'
import TrainTimes from './TrainTimes'
import { Button, Card, Why, btn } from './ui'

/** A start time for every workout of next week. `onAccept` gets the times, and the calendar gets the events in the same tap. */
export default function WeekTimes({ p, days, full, disabled, onAccept }: { p: Profile; days: DayPlan[]; full: number; disabled: boolean; onAccept: (slots: Record<string, DaySlot>) => void }) {
  const { input, times } = useSchedule(p)
  const cal = useCalendar(p)
  const saved = useStore((s) => s.planner.slots)
  // times they already picked for next week stay, until they pick another one
  const [mine, setMine] = useState<Record<string, DaySlot>>(() => Object.fromEntries(days.flatMap((d) => { const s = saved[d.date]; return s && !s.usual ? [[d.date, { start: s.start, ...(s.mins ? { mins: s.mins } : {}) }]] : [] })))
  // already signed in: look right away, without a button
  useEffect(() => { if (cal.google && getGoogleToken()) void cal.check(15) }, []) // eslint-disable-line react-hooks/exhaustive-deps
  const byHand = p.calendar === 'google' && !cal.google // no Google sign-in in this version of the app: one button for each workout
  const work = days.filter((d) => d.focus !== 'Rest')
  const ask = cal.busy && { busy: cal.busy, wake: times.wake, sleep: times.sleep, prefer: input.start, full, now: Date.now(), likes: p.trainTimes }
  const found = ask ? proposeWeek(work.map((d) => d.date), ask) : undefined
  const slots = Object.fromEntries(work.map((d): [string, DaySlot] => [d.date, mine[d.date] ?? found?.slots[d.date] ?? { start: startOf(d.date, {}, input.start) }]))
  const eventOf = (d: DayPlan) => workoutEvents({ ...input, days: [d], slots, full, alarms: [times.lead, 0] })[0]
  const accept = async () => {
    // the plan is always saved, also when the calendar does not answer
    const ok = !cal.auto || byHand || (await cal.add(work.map((d) => ({ date: d.date, ...slots[d.date], event: eventOf(d) })), days.map((d) => d.date)))
    onAccept(slots)
    if (!ok) toast('Your week is saved, but not in Google Calendar yet. Tap Try again on Plan, under your week.')
    else if (cal.auto && cal.google) toast(`Your week is saved, and ${work.length} ${work.length === 1 ? 'workout is' : 'workouts are'} in your Google Calendar.`)
  }
  return (
    <>
      {work.length > 0 && (
        <Card>
          <h2 className="text-lg font-bold leading-snug">When will you train?</h2>
          <div className="mt-3"><TrainTimes /></div>
          {cal.google && <Button size="sm" variant="secondary" block className="mt-3" disabled={cal.working} onClick={() => void cal.check(15)}>{cal.working ? 'One moment' : found ? 'Check my calendar again' : 'Find free times in my Google Calendar'}</Button>}
          <ul className="mt-2 divide-y divide-line">
            {work.map((d) => {
              const s = slots[d.date], bad = !!cal.busy && clashes(slotSpan(d.date, s, full), cal.busy)
              return (
                <li key={d.date} className="py-2">
                 <div className="flex min-h-14 items-center gap-3">
                  <span className="min-w-0 flex-1"><span className="block font-semibold">{d.name}</span><span className="block text-sm text-muted">{dayTitle(d)}, {s.mins ?? full} min{bad ? '. Busy at this time' : ''}</span></span>
                  {byHand && <a className={btn('ghost', 'sm')} href={googleLink(eventOf(d))} target="_blank" rel="noreferrer" aria-label={`Add ${d.name} to Google Calendar`}>Add</a>}
                  <input type="time" aria-label={`Start time on ${d.name}`} value={s.start} onChange={(e) => { const v = e.target.value; if (isTime(v)) setMine((x) => ({ ...x, [d.date]: { start: v } })) }} className="min-h-11 rounded-2xl border border-line bg-surface2 px-3 font-semibold" />
                 </div>
                 {ask && <TimeChips day={d.name} list={findSlots({ ...ask, date: d.date })} value={s.start} onPick={(x) => setMine((m) => ({ ...m, [d.date]: x }))} />}
                </li>
              )
            })}
          </ul>
          {byHand && <p className="mt-2 text-sm text-muted">Tap Add next to a workout to put it in your Google Calendar.</p>}
          <div className="mt-2"><AutoCalendar p={p} /></div>
          <Why>{found ? 'These times are free in your calendar, at the times of day you like, close to your usual time. Pick another one or set your own. If a gap is short, we plan a 45 or 30 minute version that keeps the big lifts.' : `Your usual time is ${timeText(startOf('', {}, input.start))}. Change any of them.`}</Why>
        </Card>
      )}
      <p role="status" className="text-sm text-muted">{cal.msg}</p>
      <Button size="lg" block disabled={disabled || cal.working} onClick={() => void accept()}>Use this plan for next week</Button>
    </>
  )
}
