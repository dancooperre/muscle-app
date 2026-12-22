import { useEffect, useRef } from 'react'
import { isComplete, useStore } from '../store'
import { pushServer, syncPush } from '../lib/pushsync'
import type { Profile } from '../lib/types'
import { useSchedule } from '../lib/useSchedule'

/** Keeps the reminder server up to date: once when the app opens, and again a moment after the plan changes. */
export default function ReminderSync() {
  const { profile, planner } = useStore()
  return isComplete(profile) && planner.push && profile.remindMethods?.includes('push') && pushServer() ? <Sync p={profile} /> : null
}
function Sync({ p }: { p: Profile }) {
  const { list } = useSchedule(p), sent = useRef('')
  useEffect(() => {
    const now = JSON.stringify(list.map((r) => [r.id, r.at, r.text]))
    if (now === sent.current) return
    const t = setTimeout(() => { void syncPush(list).then((ok) => { if (ok) sent.current = now }) }, 2000)
    return () => clearTimeout(t)
  }, [list])
  return null
}
