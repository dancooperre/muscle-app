import { useState } from 'react'
import { dayTitle } from '../lib/plan'
import { clashes, isTime, proposeWeek, slotSpan, timeText, type DaySlot } from '../lib/freetime'
import { startOf, workoutEvents } from '../lib/reminders'
import type { Profile } from '../lib/types'
import { useCalendar } from '../lib/useCalendar'
import { useSchedule } from '../lib/useSchedule'
import type { DayPlan } from '../lib/week'
import { Button, Card, Why } from './ui'

/** A start time for every workout of next week. `onAccept` gets the times, and the calendar gets the events in the same tap. */
export default function WeekTimes({ p, days, full, disabled, onAccept }: { p: Profile; days: DayPlan[]; full: number; disabled: boolean; onAccept: (slots: Record<string, DaySlot>) => void }) {
  const { input, times } = useSchedule(p)
  const cal = useCalendar(p)
  const [mine, setMine] = useState<Record<string, string>>({})
  const [add, setAdd] = useState(false)
  const work = days.filter((d) => d.focus !== 'Rest')
  const found = cal.busy ? proposeWeek(work.map((d) => d.date), { busy: cal.busy, wake: times.wake, sleep: times.sleep, prefer: input.start, full, now: Date.now() }) : undefined
  const slots = Object.fromEntries(work.map((d): [string, DaySlot] => [d.date, mine[d.date] ? { start: mine[d.date] } : found?.slots[d.date] ?? { start: startOf(d.date, {}, input.start) }]))
  const accept = async () => {
    if (add && !(await cal.add(work.map((d) => ({ date: d.date, ...slots[d.date], event: workoutEvents({ ...input, days: [d], slots, full, alarms: [times.lead, 0] })[0] })))) && cal.google) return
    onAccept(slots)
  }
  return (
    <>
      {work.length > 0 && (
        <Card>
          <h2 className="text-lg font-bold leading-snug">When will you train?</h2>
          {cal.google && <Button size="sm" variant="secondary" block className="mt-3" disabled={cal.working} onClick={() => void cal.check(15)}>{cal.working ? 'One moment' : found ? 'Check my calendar again' : 'Find free times in my Google Calendar'}</Button>}
          <ul className="mt-2 divide-y divide-line">
            {work.map((d) => {
              const s = slots[d.date], bad = !!cal.busy && clashes(slotSpan(d.date, s, full), cal.busy)
              return (
                <li key={d.date} className="flex min-h-14 items-center gap-3 py-2">
                  <span className="min-w-0 flex-1"><span className="block font-semibold">{d.name}</span><span className="block text-sm text-muted">{dayTitle(d)}, {s.mins ?? full} min{bad ? '. Busy at this time' : ''}</span></span>
                  <input type="time" aria-label={`Start time on ${d.name}`} value={s.start} onChange={(e) => { const v = e.target.value; if (isTime(v)) setMine((x) => ({ ...x, [d.date]: v })) }} className="min-h-11 rounded-2xl border border-line bg-surface2 px-3 font-semibold" />
                </li>
              )
            })}
          </ul>
          {cal.wants && <label className="mt-2 flex min-h-11 items-center gap-3 text-sm"><input type="checkbox" className="size-6 shrink-0 accent-[var(--color-accent)]" checked={add} onChange={(e) => setAdd(e.target.checked)} />Also add them to my calendar</label>}
          <Why>{found ? 'These are the free gaps in your calendar closest to your usual time. If a gap is short, we plan a 45 or 30 minute version that keeps the big lifts.' : `Your usual time is ${timeText(startOf('', {}, input.start))}. Change any of them.`}</Why>
        </Card>
      )}
      <p role="status" className="text-sm text-muted">{cal.msg}</p>
      <Button size="lg" block disabled={disabled || cal.working} onClick={() => void accept()}>Use this plan for next week</Button>
    </>
  )
}
