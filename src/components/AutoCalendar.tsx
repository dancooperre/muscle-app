import { useEffect } from 'react'
import { loadGis } from '../lib/google'
import type { Profile } from '../lib/types'
import { useCalendar } from '../lib/useCalendar'
import { useStore } from '../store'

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
