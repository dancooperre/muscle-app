import { useState } from 'react'
import { allowLock, lockKind } from '../lib/lockcard'
import type { Prefs } from '../lib/prefs'
import { installInfo } from '../lib/pwa'
import { toast } from '../lib/toast'
import { useStore } from '../store'
import { Button } from './ui'

/** Offers the lock-screen buttons once, the first time in gym mode. */
export default function LockAsk({ onPrefs }: { onPrefs: (p: Partial<Prefs>) => void }) {
  const [busy, setBusy] = useState(false)
  const on = async () => {
    setBusy(true)
    const ok = await allowLock()
    onPrefs({ lockCard: ok })
    toast(ok ? 'On. Lock your phone to see your next set.' : 'Not allowed. You can change it in your phone settings.')
  }
  return (
    <div className="space-y-2 rounded-2xl border border-line bg-surface p-3">
      <p className="text-base font-semibold">Next set from your lock screen?</p>
      <p className="text-sm text-muted">Tap Done or go up in weight without unlocking your phone. Your exercise and weight will show there.</p>
      <div className="flex gap-2"><Button size="sm" disabled={busy} onClick={() => void on()}>Turn on</Button><Button size="sm" variant="ghost" onClick={() => onPrefs({ lockCard: false })}>Not now</Button></div>
    </div>
  )
}

/** The switch under More, Gym mode. */
export function LockSetting() {
  const { prefs, setPrefs } = useStore(), kind = lockKind(), [, again] = useState(0)
  if (kind === 'none') return installInfo().ios ? <p className="mt-1 text-xs text-muted">Next set from the lock screen works on Android only. iPhones do not let a web app put buttons there.</p> : null
  const on = kind === 'on' && prefs.lockCard !== false
  const flip = async (want: boolean) => {
    if (want && kind === 'ask' && !(await allowLock())) { again((n) => n + 1); return }
    setPrefs({ lockCard: want })
  }
  return (
    <>
      <label className="flex min-h-11 items-center justify-between gap-3 text-sm"><span>Next set on my lock screen, with buttons for Done and more weight</span>
        <input type="checkbox" className="size-6 shrink-0 accent-[var(--color-accent)]" checked={on} disabled={kind === 'blocked'} onChange={(e) => void flip(e.target.checked)} /></label>
      <p className="text-xs text-muted">{kind === 'blocked' ? 'Notifications are blocked for this app. Allow them in your phone settings first.' : 'No buttons? Swipe down on the card. If there is no card, let your phone show notifications and their content on the lock screen.'}</p>
    </>
  )
}
