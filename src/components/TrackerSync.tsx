import { useEffect } from 'react'
import { isBadDay } from '../lib/daycheck'
import { careful, isDue, minuteDays, readMinutes, readTracker, trackerKey, trackerOn } from '../lib/tracker'
import { ymd } from '../lib/week'
import { useStore } from '../store'

let busy = false
/** Gets the newest nights. Undefined when nothing was asked. */
export async function refreshTracker(now = false): Promise<'ok' | 'signin' | 'busy' | undefined> {
  const t = useStore.getState().tracker
  if (busy || !t || !trackerOn() || (!now && !isDue(t)) || navigator.onLine === false) return undefined
  busy = true
  try {
    const key = trackerKey(), got = await readTracker(t)
    if (got.ok && !careful(useStore.getState().profile) && !got.data.missing?.includes('heart')) got.data.fine = await readMinutes(minuteDays(t))
    const s = useStore.getState()
    // disconnected, or signed in again, while it was on its way
    if (!s.tracker || (key && trackerKey() === undefined && got.ok)) return undefined
    if (!got.ok) { if (got.why === 'signin') s.setTracker({ ...s.tracker, out: true }); return got.why }
    const today = ymd(new Date()), was = isBadDay(s.checks[today], s.profile.age)
    s.addTracked(got.data)
    const next = useStore.getState()
    // a draft that was made shorter for a night that turned out fine is built again
    if (was !== isBadDay(next.checks[today], next.profile.age) && next.sessions[today]?.trimmed) next.dropDraft(today)
    return 'ok'
  } finally { busy = false }
}
/** Looks when the app opens and when they come back to it. */
export default function TrackerSync() {
  const on = useStore((s) => !!s.tracker && !s.tracker.out)
  useEffect(() => {
    if (!on) return
    const go = () => { if (!document.hidden) void refreshTracker() }
    go()
    document.addEventListener('visibilitychange', go)
    return () => document.removeEventListener('visibilitychange', go)
  }, [on])
  return null
}
