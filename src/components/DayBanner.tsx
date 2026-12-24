import { Link } from 'react-router-dom'
import { daysAt, type CalDay } from '../lib/alldays'
import { useStore } from '../store'
import Sticker from './Sticker'

/** A holiday in its own colour, with its own picture. The words are white on every colour (alldays.test.ts checks them). */
export default function DayBanner({ day, today }: { day: CalDay; today?: boolean }) {
  return (
    <div className="relative flex min-h-16 items-center gap-3 overflow-hidden rounded-2xl px-4 py-2 text-white" style={{ background: day.color }}>
      <span aria-hidden className="absolute -right-2 -top-3 opacity-25"><Sticker id={day.sticker} size={84} tilt={14} /></span>
      <Sticker id={day.sticker} size={42} tilt={-6} />
      <p className="relative min-w-0 flex-1 break-words font-bold">{today ? `Today: ${day.name}` : day.name}{day.note && <span className="block text-sm font-normal">{day.note}</span>}</p>
    </div>
  )
}
/** On the Plan tab: the smaller holidays of today. The big ones have HolidayCard. */
export function TodayBanner({ date }: { date: string }) {
  const hide = useStore((s) => s.planner.hideDays), list = daysAt(date, hide).filter((d) => !d.big)
  if (!list.length) return null
  return <Link to="/calendar" className="block space-y-2" aria-label={`Today: ${list.map((d) => d.name).join(', ')}. Open my calendar`}>{list.slice(0, 2).map((d) => <DayBanner key={d.id} day={d} today />)}</Link>
}
