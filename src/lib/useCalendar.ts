import { useState } from 'react'
import { useStore } from '../store'
import type { Span } from './freetime'
import { SignedOut, connectGoogle, getGoogleToken, googleClientId, listBusy, syncEvents, type PlannedEvent } from './google'
import { buildIcs, downloadIcs } from './ics'
import type { Profile } from './types'
import { addDays } from './week'

/** Kept for this visit only, never saved: when they are busy in the next week. */
let known: Span[] | undefined
/** One at a time, so two screens never add the same workout twice. */
let queue: Promise<unknown> = Promise.resolve()

/** Their calendar: really connected for Google (when the app has a client ID), a calendar file for everyone else. */
export function useCalendar(p: Partial<Profile>) {
  const { planner, setPlanner } = useStore()
  const google = p.calendar === 'google' && !!googleClientId()
  const [busy, setBusy] = useState<Span[] | undefined>(known)
  const [working, setWorking] = useState(false)
  const [msg, setMsg] = useState<string>()
  const ours = Object.values(planner.slots).flatMap((s) => (s.eventId ? [s.eventId] : []))

  async function run<T>(f: () => Promise<T>): Promise<T | undefined> {
    setWorking(true); setMsg(undefined)
    try {
      if (!getGoogleToken()) await connectGoogle(googleClientId()!)
      try { return await f() } catch (e) { if (!(e instanceof SignedOut)) throw e; await connectGoogle(googleClientId()!); return await f() }
    } catch (e) {
      setMsg(/popup|access_denied/.test(e instanceof Error ? e.message : '') ? 'Google sign-in was closed or not allowed. Your plan is unchanged.' : 'We could not reach your calendar. Your plan is unchanged, so try again later.')
    } finally { setWorking(false) }
  }
  /** Busy times from now until a week from now, or the end of next week. */
  const check = (days = 8) => run(async () => { const now = Date.now(); known = await listBusy(now, addDays(new Date(), days).getTime(), ours); setBusy(known); return known })
  /**
   * Puts workouts in the calendar. `events` go by date, so a workout that is already there is moved, not added twice.
   * With `dates`, our workouts on those days that are not planned any more are taken out of Google Calendar.
   */
  const add = async (events: PlannedEvent[], dates: string[] = []) => {
    if (!google) { downloadIcs('muscle-app-workouts.ics', buildIcs(events.map((e) => e.event))); setMsg('Calendar file downloaded. Open it to add the alerts to your calendar.'); return true }
    const mine = queue.then(() => run(async () => {
      await syncEvents(dates, events, () => useStore.getState().planner.slots, (date, slot) => setPlanner((x) => ({ slots: { ...x.slots, [date]: slot } })))
      setMsg(!events.length ? 'Your Google Calendar is up to date.' : events.length === 1 ? 'Added to your Google Calendar.' : `${events.length} workouts added to your Google Calendar.`)
      return true
    }))
    queue = mine
    return !!(await mine)
  }
  return { google, wants: p.calendar !== 'none' && p.calendar !== undefined, /** they said yes to adding every week by itself */ auto: !!planner.autoCal, busy, working, msg, check, add }
}
