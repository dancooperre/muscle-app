import { useState } from 'react'
import { useStore } from '../store'
import { SignedOut, connectGoogle, getGoogleToken, googleClientId, dropOld, openCalendar, syncEvents, syncExtras, type Extra, type PlannedEvent } from './google'
import { buildIcs, downloadIcs } from './ics'
import { busyOf } from './mycal'
import { nextDays } from './reminders'
import type { Profile } from './types'
import { ymd } from './week'

/** One at a time, so two screens never add the same workout twice. */
let queue: Promise<unknown> = Promise.resolve()

/** Their calendar: really connected for Google (when the app has a client ID), a calendar file for everyone else. */
export function useCalendar(p: Partial<Profile>) {
  const { planner, setPlanner } = useStore()
  const google = p.calendar === 'google' && !!googleClientId()
  const [working, setWorking] = useState(false)
  const [msg, setMsg] = useState<string>()
  /** from the events they typed in or imported. Google never tells us */
  const busy = busyOf(planner, nextDays(ymd(new Date()), 21))

  async function run<T>(f: () => Promise<T>): Promise<T | undefined> {
    setWorking(true); setMsg(undefined)
    try {
      if (!getGoogleToken()) await connectGoogle(googleClientId()!)
      try { return await f() } catch (e) { if (!(e instanceof SignedOut)) throw e; await connectGoogle(googleClientId()!); return await f() }
    } catch (e) {
      setMsg(/popup|access_denied/.test(e instanceof Error ? e.message : '') ? 'Google sign-in was closed or not allowed. Your plan is unchanged.' : 'We could not reach your calendar. Your plan is unchanged, so try again later.')
    } finally { setWorking(false) }
  }
  /** Our own calendar at Google. A new one starts empty, so what we knew about older events goes. */
  const ownCalendar = async (): Promise<string> => {
    const { gcal, slots } = useStore.getState().planner, id = await openCalendar(gcal)
    if (id === gcal) return id
    setPlanner((x) => ({ gcal: id, gx: undefined, slots: Object.fromEntries(Object.entries(x.slots).map(([d, { eventId: _, synced: __, ...s }]) => [d, s])) }))
    if (!gcal) await dropOld(Object.entries(slots).flatMap(([d, s]) => (s.eventId && d >= ymd(new Date()) ? [s.eventId] : [])))
    return id
  }
  /**
   * Puts workouts in the calendar. `events` go by date, so a workout that is already there is moved, not added twice.
   * With `dates`, our workouts on those days that are not planned any more are taken out of Google Calendar.
   */
  const add = async (events: PlannedEvent[], dates: string[] = [], extras?: Extra[]) => {
    if (!google) { downloadIcs('muscle-app-workouts.ics', buildIcs(events.map((e) => e.event))); setMsg('Calendar file downloaded. Open it to add the alerts to your calendar.'); return true }
    const mine = queue.then(() => run(async () => {
      const id = await ownCalendar(), today = ymd(new Date())
      await syncEvents(id, dates, events, () => useStore.getState().planner.slots, (date, slot) => setPlanner((x) => ({ slots: { ...x.slots, [date]: slot } })))
      if (extras) await syncExtras(id, extras, () => useStore.getState().planner.gx ?? {}, (key, x) => setPlanner((s) => { const { [key]: _, ...gx } = s.gx ?? {}; return { gx: Object.fromEntries([...Object.entries(gx), ...(x ? [[key, x] as const] : [])].filter(([k]) => k.slice(-10) >= today)) } }), today)
      setMsg(!events.length ? 'Your Google Calendar is up to date.' : events.length === 1 ? 'Added to your Google Calendar.' : `${events.length} workouts added to your Google Calendar.`)
      return true
    }))
    queue = mine
    return !!(await mine)
  }
  return { google, wants: p.calendar !== 'none' && p.calendar !== undefined, /** they said yes to adding every week by itself */ auto: !!planner.autoCal, busy, working, msg, add }
}
