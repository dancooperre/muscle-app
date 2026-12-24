import { useEffect, useRef, useState } from 'react'
import { getGoogleToken, loadGis } from '../lib/google'
import type { Profile } from '../lib/types'
import { useCalendar } from '../lib/useCalendar'
import { useWeekSync } from '../lib/useWeekSync'
import { useStore } from '../store'
import { Button, Card } from './ui'

/** One yes, and every week goes to their calendar. Off until they switch it on. */
export default function AutoCalendar({ p, onYes }: { p: Partial<Profile>; onYes?: () => void }) {
  const setPlanner = useStore((s) => s.setPlanner)
  const { google, wants, auto } = useCalendar(p)
  useEffect(() => { if (google) loadGis().catch(() => {}) }, [google]) // ready before the tap, or the phone blocks the sign-in window
  // Google without a sign-in: phones can not open calendar files in Google Calendar, so each workout has its own button instead
  if (!wants || (p.calendar === 'google' && !google)) return null
  return (
    <div>
      <label className="flex min-h-11 items-center gap-3 text-sm"><input type="checkbox" className="size-6 shrink-0 accent-[var(--color-accent)]" checked={auto} onChange={(e) => { setPlanner({ autoCal: e.target.checked || undefined }); if (e.target.checked) onYes?.() }} />{google ? 'Keep my Muscle App calendar in Google Calendar up to date' : 'Add my workouts to my calendar every Sunday'}</label>
      <p className="text-xs text-muted">{google ? 'It happens by itself, also when your plan changes. Google may ask you to sign in now and then.' : 'When you save your week you get a calendar file. Open it to add the workouts.'}</p>
      {google && <p className="text-xs text-muted">Your workouts, food plan and the events you type in go in their own calendar, named Muscle App. We can not see or change your other calendars. <a className="inline-flex min-h-11 items-center underline" href="privacy.html#google">Privacy policy</a></p>}
    </div>
  )
}

/** In Settings: a yes puts this week and next week in right away. The button is for people who want it just once. */
export function CalendarSetting({ p }: { p: Profile }) {
  const cal = useWeekSync(p), now = () => void cal.sync(cal.upcoming), made = useStore((s) => !!s.planner.gcal)
  return (
    <>
      <AutoCalendar p={p} onYes={cal.google ? now : undefined} />
      {cal.google && !cal.auto && made && <Button variant="secondary" block icon="calendar" className="mt-3" disabled={cal.working} onClick={now}>{cal.working ? 'One moment' : 'Only add this week and next week'}</Button>}
      <p role="status" className="mt-1 text-sm">{cal.auto && cal.working ? 'Saving to your Google Calendar' : cal.msg ?? ''}</p>
    </>
  )
}

/** Always there, whatever they answered about calendars: a button until it works, then a line that says so (Dan, December 24, 2026: he could not find it). */
export function GoogleConnect({ p }: { p: Profile }) {
  const cal = useWeekSync({ ...p, calendar: 'google' }), { setAnswer, setPlanner } = useStore(), made = useStore((s) => !!s.planner.gcal)
  const on = made && cal.auto && p.calendar === 'google'
  useEffect(() => { if (cal.google && !on) loadGis().catch(() => {}) }, [cal.google, on])
  if (!cal.google) return null
  const connect = async () => {
    // only a sign-in that worked changes their calendar answer
    if (await cal.sync(cal.upcoming)) { setAnswer('calendar', 'google'); setPlanner({ autoCal: true }) }
  }
  return (
    <Card>
      <h2 className="font-bold">Google Calendar</h2>
      <p className="mt-1 text-sm text-muted">{on ? 'Connected. Your workouts and food plan are in a calendar named Muscle App.' : 'Not connected yet. Sign in once, and your workouts and food plan show in Google Calendar, in a calendar of their own.'}</p>
      {!on && <Button block icon="calendar" className="mt-3" disabled={cal.working} onClick={() => void connect()}>{cal.working ? 'One moment' : 'Connect Google Calendar'}</Button>}
      {!on && <p role="status" className="mt-2 text-sm empty:hidden">{cal.msg}</p>}
    </Card>
  )
}

/** After a failed or closed sign-in, no window opens by itself until the app is opened again. */
let stopped = false
/** On the Plan tab: whatever changed in the plan goes to Google Calendar without a button. */
export function AutoSync({ p }: { p: Profile }) {
  const cal = useWeekSync(p), key = cal.changedKey
  const [failed, setFailed] = useState(stopped), [busy, setBusy] = useState(false)
  const tried = useRef('') // the same changes are never sent twice in a row
  const go = async () => {
    tried.current = key; setBusy(true)
    const ok = await cal.sync(cal.changed)
    stopped = !ok; setFailed(!ok); setBusy(false)
  }
  const latest = useRef(go)
  useEffect(() => { latest.current = go })
  useEffect(() => {
    if (!key || busy || failed || key === tried.current) return
    let off = false
    const start = () => { if (!off) { stop(); void latest.current() } }
    const stop = () => { off = true; document.removeEventListener('click', start, true) }
    if (getGoogleToken()) start()
    // signed out: phones only open the sign-in window right after a tap, such as the one that opened this tab
    else loadGis().then(() => { if (off) return; if (navigator.userActivation?.isActive) start(); else document.addEventListener('click', start, true) }).catch(() => {})
    return stop
  }, [key, busy, failed])
  return (
    <>
      <p role="status" className="mt-3 text-sm text-muted">{busy ? 'Saving to your Google Calendar' : failed ? cal.msg ?? 'Your newest changes are not in your Google Calendar yet.' : key && key !== tried.current ? 'Your plan changed. Your next tap here saves it to your Google Calendar.' : 'Your Muscle App calendar is up to date in Google Calendar.'}</p>
      {failed && !busy && <Button variant="secondary" block icon="calendar" className="mt-2" onClick={() => void go()}>Try again</Button>}
    </>
  )
}
