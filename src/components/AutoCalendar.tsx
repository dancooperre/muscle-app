import { useEffect } from 'react'
import { loadGis } from '../lib/google'
import { atTime } from '../lib/freetime'
import { startOf } from '../lib/reminders'
import type { Profile } from '../lib/types'
import { useCalendar } from '../lib/useCalendar'
import { useSchedule } from '../lib/useSchedule'
import { useWeekSync } from '../lib/useWeekSync'
import { addDays, parseYmd, weekKey, ymd } from '../lib/week'
import { useStore } from '../store'
import { Button } from './ui'

/** One yes, and every saved week goes to their calendar. Off until they switch it on. */
export default function AutoCalendar({ p }: { p: Partial<Profile> }) {
  const setPlanner = useStore((s) => s.setPlanner)
  const { google, wants, auto } = useCalendar(p)
  useEffect(() => { if (google && auto) loadGis().catch(() => {}) }, [google, auto])
  // Google without a sign-in: phones can not open calendar files in Google Calendar, so each workout has its own button instead
  if (!wants || (p.calendar === 'google' && !google)) return null
  return (
    <div>
      <label className="flex min-h-11 items-center gap-3 text-sm"><input type="checkbox" className="size-6 shrink-0 accent-[var(--color-accent)]" checked={auto} onChange={(e) => setPlanner({ autoCal: e.target.checked || undefined })} />{google ? 'Add my workouts to my Google Calendar every Sunday' : 'Add my workouts to my calendar every Sunday'}</label>
      <p className="text-xs text-muted">{google ? 'It happens when you save your week. Google may ask you to sign in. Change your days later, and the calendar changes too.' : 'When you save your week you get a calendar file. Open it to add the workouts.'}</p>
    </div>
  )
}

/** No need to wait for Sunday: the rest of this week and all of next week, in one tap. Only for a connected Google Calendar. */
export function CalendarNow({ p }: { p: Profile }) {
  const { days, input } = useSchedule(p), cal = useWeekSync(p)
  if (!cal.google) return null
  const end = ymd(addDays(parseYmd(weekKey(new Date())), 14)), now = days.filter((d) => d.today && !d.done && d.date < end && (d.focus === 'Rest' || atTime(d.date, startOf(d.date, input.slots, input.start)) > Date.now())) // not one that should have started already
  return (
    <>
      <Button variant="secondary" block icon="calendar" className="mt-3" disabled={cal.working} onClick={() => void cal.sync(now)}>{cal.working ? 'One moment' : cal.has(now.map((d) => d.date)) ? 'Update my workouts in Google Calendar' : 'Add my workouts to Google Calendar now'}</Button>
      <p className="mt-1 text-xs text-muted">This week and next week.</p>
      <p role="status" className="mt-1 text-sm">{cal.msg}</p>
    </>
  )
}
