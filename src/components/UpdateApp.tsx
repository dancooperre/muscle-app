import { useEffect, useState } from 'react'
import { VERSION, isNewer, latestVersion, updateApp, updateNote, versionText } from '../lib/update'
import { Button, Card, Why } from './ui'
import Icon from './Icon'

const CHECK_EVERY = 30 * 60_000
const OFFLINE = 'We could not reach the app site. Check your internet and try again. Nothing was changed.'
// read once when the app opens, so a redraw cannot lose it
const firstNote = typeof window === 'undefined' ? undefined : updateNote(window.sessionStorage)

/** "New version available, tap to update", and what happened after an update. */
export function UpdateBanner() {
  const [ready, setReady] = useState(false)
  const [note, setNote] = useState(firstNote)
  const [busy, setBusy] = useState(false)
  useEffect(() => {
    let last = 0
    const look = () => {
      if (document.visibilityState !== 'visible' || Date.now() - last < CHECK_EVERY) return
      last = Date.now()
      void latestVersion().then((v) => { if (isNewer(v)) setReady(true) })
    }
    look()
    document.addEventListener('visibilitychange', look)
    return () => document.removeEventListener('visibilitychange', look)
  }, [])
  if (!ready && !note) return null
  const go = async () => { setBusy(true); if (!(await updateApp())) { setBusy(false); setReady(false); setNote(OFFLINE) } }
  return (
    <div className="mx-auto w-full max-w-md px-4 pt-[max(0.75rem,env(safe-area-inset-top))] md:max-w-3xl md:px-6">
      <div role="status" className="flex items-center gap-2 rounded-2xl border border-accent/40 bg-accent/10 py-1 pl-3 pr-1 text-sm">
        {ready
          ? <button className="min-h-11 flex-1 text-left font-semibold" disabled={busy} onClick={() => void go()}>{busy ? 'Updating...' : 'New version available, tap to update'}</button>
          : <p className="flex-1 py-2">{note}</p>}
        <button aria-label="Dismiss" className="flex size-11 shrink-0 items-center justify-center text-muted" onClick={() => { setReady(false); setNote(undefined) }}><Icon name="x" size={18} /></button>
      </div>
    </div>
  )
}

export default function UpdateCard() {
  const [state, setState] = useState<'idle' | 'busy' | 'offline'>('idle')
  const go = async () => { setState('busy'); if (!(await updateApp())) setState('offline') }
  return (
    <Card>
      <p className="text-sm">Version {versionText(VERSION)}</p>
      <p className="mt-1 text-sm text-muted">Get the newest features. Your plan, workouts, weights and settings stay as they are.</p>
      <Button block variant="secondary" className="mt-3" disabled={state === 'busy'} onClick={() => void go()}>{state === 'busy' ? 'Updating...' : 'Update app'}</Button>
      {state === 'offline' && <p role="alert" className="mt-2 text-sm">{OFFLINE}</p>}
      <Why>The app keeps a copy of its files on your phone so it works with no internet. This button swaps that copy for the newest one. It does not touch anything you saved.</Why>
    </Card>
  )
}
