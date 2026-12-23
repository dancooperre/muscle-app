import { clashes, findSlot, isTime, slotSpan, timeText, type DaySlot } from '../lib/freetime'
import { startOf, workoutEvents } from '../lib/reminders'
import type { Profile } from '../lib/types'
import { useCalendar } from '../lib/useCalendar'
import { useSchedule } from '../lib/useSchedule'
import { useStore } from '../store'
import { Button, Card, Why, inputCls } from './ui'

/** When today's workout starts, a better time when their calendar is full, and a button to put it in the calendar. */
export default function WorkoutTime({ p, date }: { p: Profile; date: string }) {
  const { planner, setPlanner } = useStore()
  const { input, times, full } = useSchedule(p)
  const cal = useCalendar(p)
  const { usual: _, ...own } = planner.slots[date] ?? {}
  const slot: DaySlot = { ...own, start: startOf(date, input.slots, input.start) }
  const mins = Math.min(full, slot.mins ?? full)
  const save = (x: DaySlot) => setPlanner((s) => ({ slots: { ...s.slots, [date]: { ...x, ...(s.slots[date]?.eventId ? { eventId: s.slots[date].eventId } : {}) } } }))
  const clash = !!cal.busy && clashes(slotSpan(date, slot, full), cal.busy)
  const better = clash ? findSlot({ date, busy: cal.busy!, wake: times.wake, sleep: times.sleep, prefer: slot.start, full, now: Date.now() }) : undefined
  const add = (x: DaySlot) => cal.add([{ date, ...x, event: workoutEvents({ ...input, days: input.days.filter((d) => d.date === date), slots: { [date]: x }, full, alarms: [times.lead, 0] })[0] }])
  return (
    <Card help="time">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <label className="min-w-0 flex-[1_1_9rem] text-sm text-muted">Today's workout starts at
          <input type="time" className={`${inputCls} mt-1 text-text`} value={slot.start} onChange={(e) => { if (isTime(e.target.value)) save({ ...slot, start: e.target.value }) }} /></label>
        <p className="pb-3 font-semibold">{mins} min</p>
      </div>
      {slot.mins && slot.mins < full && <button className="min-h-11 text-sm font-semibold text-accent" onClick={() => save({ start: slot.start })}>Short version today. Use the full {full} min</button>}
      {clash && (
        <div className="mt-3 rounded-2xl bg-surface2 p-3">
          <p className="font-semibold">Your calendar is busy at {timeText(slot.start)}</p>
          {better
            ? <><p className="mt-1 text-sm">Train at {timeText(better.start)} for {better.mins ?? full} min instead?</p><Button size="sm" className="mt-2" onClick={() => { save(better); if (slot.eventId) void add(better) }}>Use {timeText(better.start)}</Button></>
            : <p className="mt-1 text-sm">There is no free gap of 30 minutes left today. You can move this workout to another day on the Workout tab.</p>}
          <Why>We look for the longest version that fits between your busy times: all of it, 45 minutes or 30 minutes. The shorter ones keep your big lifts and drop smaller exercises.</Why>
        </div>
      )}
      {cal.busy && !clash && <p className="mt-2 text-sm">Your calendar is free at that time.</p>}
      {cal.wants && (
        <div className="mt-3 grid gap-2">
          {cal.google && <Button size="sm" variant="secondary" disabled={cal.working} onClick={() => void cal.check()}>{cal.working ? 'One moment' : 'Check my Google Calendar'}</Button>}
          {!clash && !(cal.google && cal.auto) && <Button size="sm" variant="secondary" icon="calendar" disabled={cal.working} onClick={() => void add({ start: slot.start, ...(slot.mins ? { mins: slot.mins } : {}) })}>{slot.eventId ? 'Update it in my calendar' : 'Add to my calendar'}</Button>}
        </div>
      )}
      <p role="status" className="text-sm text-muted">{cal.msg}</p>
    </Card>
  )
}
