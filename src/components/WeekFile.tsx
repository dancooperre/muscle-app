import { downloadIcs } from '../lib/ics'
import { planIcs } from '../lib/reminders'
import type { Profile } from '../lib/types'
import { useSchedule } from '../lib/useSchedule'
import { useWeekSync } from '../lib/useWeekSync'
import type { DayPlan } from '../lib/week'
import { AutoSync } from './AutoCalendar'
import { Button } from './ui'

/** The week in Google Calendar when it is connected, or as a calendar file with an alert for every reminder they chose. */
export default function WeekFile({ p, days }: { p: Profile; days: DayPlan[] }) {
  const { input, full } = useSchedule(p), cal = useWeekSync(p), dates = days.map((d) => d.date)
  if (cal.google && cal.auto) return <AutoSync p={p} />
  if (cal.google) return (
    <>
      <Button variant="secondary" block icon="calendar" className="mt-2" disabled={cal.working} onClick={() => void cal.sync(days)}>{cal.working ? 'One moment' : cal.has(dates) ? 'Update this week in my Google Calendar' : 'Add this week to my Google Calendar'}</Button>
      <p role="status" className="mt-1 text-sm text-muted">{cal.msg}</p>
    </>
  )
  return <Button variant="secondary" block icon="calendar" className="mt-2" onClick={() => downloadIcs(`muscle-app-${dates[0]}.ics`, planIcs({ ...input, days: input.days.filter((d) => dates.includes(d.date)), full, more: cal.extras.filter((x) => dates.includes(x.date)).map((x) => x.event) }))}>Add this week to my calendar</Button>
}
