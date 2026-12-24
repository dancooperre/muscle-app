import { useEffect } from 'react'
import { FRESH, readDue } from '../lib/callinks'
import { pushServer } from '../lib/pushsync'
import { useStore } from '../store'

let busy = false
/** Reads the linked calendars again. `all` also reads the ones that were read a moment ago. */
export async function refreshLinks(all = false): Promise<void> {
  const links = useStore.getState().planner.links
  if (busy || !links?.length || !pushServer() || navigator.onLine === false) return
  busy = true
  try { const change = await readDue(links, Date.now(), all); useStore.getState().setPlanner((s) => (s.links ? { links: change(s.links) } : {})) } finally { busy = false }
}
/** Keeps linked calendars up to date: when the app opens, when they come back to it, and every few minutes while it is open. */
export default function LinkSync() {
  const on = useStore((s) => !!s.planner.links?.length)
  useEffect(() => {
    if (!on) return
    const go = () => { if (!document.hidden) void refreshLinks() }
    go()
    const t = setInterval(go, FRESH)
    document.addEventListener('visibilitychange', go); window.addEventListener('online', go)
    return () => { clearInterval(t); document.removeEventListener('visibilitychange', go); window.removeEventListener('online', go) }
  }, [on])
  return null
}
