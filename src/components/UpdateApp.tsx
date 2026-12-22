import { useEffect, useState } from 'react'
import { VERSION, isNewer, latestVersion, updateApp, updateNote, versionText } from '../lib/update'
import { LATEST, UPDATES, unseen, updateTitle, type Update } from '../data/updates'
import { shortDate } from '../lib/timeset'
import { useStore } from '../store'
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
  const { done, help, setHelp } = useStore(), news = done ? unseen(help.seen) : []
  if (!ready && news.length) return <WhatsNew news={news} updated={!!firstNote} onClose={() => { setNote(undefined); setHelp({ seen: LATEST }) }} />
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

const Lines = ({ u }: { u: Update }) => <ul className="mt-1 list-disc space-y-1 pl-5 text-sm text-muted">{u.lines.map((l) => <li key={l}>{l}</li>)}</ul>

/** Shown once, the first time someone opens a newer version. */
function WhatsNew({ news, updated, onClose }: { news: Update[]; updated: boolean; onClose: () => void }) {
  const [top, ...more] = news
  return (
    <div className="mx-auto w-full max-w-md px-4 pt-[max(0.75rem,env(safe-area-inset-top))] md:max-w-3xl md:px-6">
      <section aria-label="What's new" className="rounded-3xl border border-accent/40 bg-accent/10 p-4">
        <p className="text-xs font-semibold uppercase tracking-widest text-muted">What's new</p>
        <h2 className="mt-1 text-lg font-bold">{updateTitle(top)}</h2>
        <Lines u={top} />
        {more.length > 0 && <p className="mt-2 text-sm text-muted">Also new: {more.map((u) => u.name).join(', ')}. The full list is in Settings, under App updates.</p>}
        {updated && <p className="mt-2 text-sm text-muted">Your data is all still here.</p>}
        <Button block className="mt-3" onClick={onClose}>Got it</Button>
      </section>
    </div>
  )
}

function History() {
  const [open, setOpen] = useState(false)
  return (
    <>
      <button aria-expanded={open} className="mt-2 flex min-h-11 w-full items-center justify-between gap-2 text-left text-sm font-semibold" onClick={() => setOpen(!open)}>See every update<Icon name={open ? 'up' : 'down'} size={18} /></button>
      {open && <ul className="space-y-3">{UPDATES.map((u) => <li key={u.n}><p className="text-sm font-semibold">{updateTitle(u)}</p><p className="text-xs text-muted">{shortDate(u.date)}</p><Lines u={u} /></li>)}</ul>}
    </>
  )
}

export default function UpdateCard() {
  const [state, setState] = useState<'idle' | 'busy' | 'offline'>('idle')
  const go = async () => { setState('busy'); if (!(await updateApp())) setState('offline') }
  return (
    <Card>
      <p className="font-semibold">{updateTitle(UPDATES[0])}</p>
      <p className="text-xs text-muted">Version {versionText(VERSION)}</p>
      <p className="mt-1 text-sm text-muted">Get the newest features. Your plan, workouts, weights and settings stay as they are.</p>
      <Button block variant="secondary" className="mt-3" disabled={state === 'busy'} onClick={() => void go()}>{state === 'busy' ? 'Updating...' : 'Update app'}</Button>
      {state === 'offline' && <p role="alert" className="mt-2 text-sm">{OFFLINE}</p>}
      <History />
      <Why>The app keeps a copy of its files on your phone so it works with no internet. This button swaps that copy for the newest one. It does not touch anything you saved.</Why>
    </Card>
  )
}
