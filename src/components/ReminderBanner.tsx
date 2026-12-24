import { useStore } from '../store'
import { dueNow } from '../lib/reminders'
import type { Profile } from '../lib/types'
import { useSchedule } from '../lib/useSchedule'
import { Link } from 'react-router-dom'
import { PAGE } from '../lib/pushsync'
import { ymd } from '../lib/week'
import Icon from './Icon'

/** In-app reminder: the newest one that is due when the app is open, if "In app" is one of the chosen options. */
export default function ReminderBanner({ p }: { p: Profile }) {
  const { planner, setPlanner } = useStore()
  const { list } = useSchedule(p)
  const due = p.remindMethods?.includes('inapp') ? dueNow(list, Date.now()) : undefined
  if (!due || planner.asked[`seen:${due.id}`]) return null
  return (
    <div role="status" className="flex items-center gap-3 rounded-3xl border border-accent/40 bg-accent/10 py-2 pl-4 pr-1 text-sm">
      <Icon name="bell" size={18} className="text-accent" />
      <Link to={`/${PAGE[due.kind]}`} className="flex min-h-11 flex-1 items-center">{due.text}</Link>
      <button onClick={() => setPlanner((x) => ({ asked: { ...x.asked, [`seen:${due.id}`]: ymd(new Date()) } }))} aria-label="Dismiss reminder" className="flex size-11 items-center justify-center text-muted"><Icon name="x" size={18} /></button>
    </div>
  )
}
