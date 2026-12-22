import { useEffect, useState } from 'react'
import { installInfo } from '../lib/pwa'
import { Button, Card, Why } from './ui'

type Deferred = Event & { prompt: () => Promise<void>; userChoice: Promise<{ outcome: string }> }

/** Asks the user to install before the first workout. Hidden once installed or dismissed. */
export default function InstallCard({ always }: { /** also after "Not now", when they need it for reminders */ always?: boolean } = {}) {
  const info = installInfo()
  const [ev, setEv] = useState<Deferred | undefined>()
  const [hidden, setHidden] = useState(() => { try { return localStorage.getItem('muscle-install-hidden') === '1' } catch { return false } })
  useEffect(() => {
    const h = (e: Event) => { e.preventDefault(); setEv(e as Deferred) }
    window.addEventListener('beforeinstallprompt', h)
    return () => window.removeEventListener('beforeinstallprompt', h)
  }, [])
  if (info.standalone || (hidden && !always)) return null
  const hide = () => { try { localStorage.setItem('muscle-install-hidden', '1') } catch { /* private mode */ } setHidden(true) }
  return (
    <Card tone="hero">
      <h2 className="text-lg font-bold">{always ? 'Install the app to get notifications' : 'Install the app before your first workout'}</h2>
      <p className="mt-1 text-sm text-muted">It opens full screen, works offline in the gym, and keeps the screen on in gym mode.</p>
      {info.ios ? (
        <ol className="mt-3 space-y-2 text-sm">
          <li className="flex items-center gap-3"><span aria-hidden className="flex size-10 shrink-0 items-center justify-center rounded-xl bg-surface2">
            <svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M12 3v12M8 7l4-4 4 4M5 12v7a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2v-7" /></svg></span>
            <span>1. Tap the <b>Share</b> button at the bottom of Safari.</span></li>
          <li className="flex items-center gap-3"><span aria-hidden className="flex size-10 shrink-0 items-center justify-center rounded-xl bg-surface2">
            <svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round"><rect x="4" y="4" width="16" height="16" rx="3" /><path d="M12 8v8M8 12h8" /></svg></span>
            <span>2. Scroll down and tap <b>Add to Home Screen</b>, then <b>Add</b>.</span></li>
        </ol>
      ) : ev ? (
        <Button block className="mt-3" icon="download" onClick={() => { void ev.prompt().then(() => ev.userChoice).then(() => setEv(undefined)).catch(() => {}) }}>Install app</Button>
      ) : (
        <p className="mt-3 text-sm">Open your browser menu and choose <b>Install app</b> or <b>Add to Home screen</b>.</p>
      )}
      <Why>The installed iPhone app keeps its own storage, separate from Safari. Export your data in Settings first if you already entered answers in Safari, then import it in the installed app.</Why>
      {!always && <Button variant="ghost" size="sm" className="mt-1" onClick={hide}>Not now</Button>}
    </Card>
  )
}
