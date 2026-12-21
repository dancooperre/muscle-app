import { useEffect, useState } from 'react'
import { Button, ProgressBar } from './ui'

/** Counts down to a saved end time, so a reload or closed tab does not lose it. Sits just above the tab bar. */
export default function RestTimer({ endsAt, total = 90, onSkip, onAdd }: { endsAt?: number; total?: number; onSkip: () => void; onAdd: () => void }) {
  const [now, setNow] = useState(() => Date.now())
  useEffect(() => {
    if (!endsAt) return
    setNow(Date.now())
    const t = setInterval(() => setNow(Date.now()), 500)
    return () => clearInterval(t)
  }, [endsAt])
  const left = endsAt ? Math.max(0, Math.ceil((endsAt - now) / 1000)) : 0
  useEffect(() => {
    if (endsAt && left === 0) { try { navigator.vibrate?.(200) } catch { /* not supported */ } }
  }, [endsAt, left])
  if (!endsAt) return null
  const mm = Math.floor(left / 60), ss = String(left % 60).padStart(2, '0')
  return (
    <div role="timer" aria-live="off" className="fixed inset-x-0 z-10 px-3" style={{ bottom: 'calc(var(--tab-h) + env(safe-area-inset-bottom) + 0.5rem)' }}>
      <div className="mx-auto max-w-md rounded-3xl border border-accent/60 bg-surface/95 p-3 shadow-2xl backdrop-blur-xl md:max-w-3xl">
        <div className="flex items-center justify-between gap-3">
          <div className="pl-1">
            <p className="text-xs font-semibold uppercase tracking-widest text-muted">{left > 0 ? 'Rest' : 'Rest over, go again'}</p>
            <p className="text-3xl font-extrabold tabular-nums text-accent">{mm}:{ss}</p>
          </div>
          <div className="flex gap-2">
            <Button variant="secondary" size="sm" onClick={onAdd}>+30s</Button>
            <Button variant="primary" size="sm" onClick={onSkip}>{left > 0 ? 'Skip' : 'Dismiss'}</Button>
          </div>
        </div>
        <div className="mt-2"><ProgressBar value={Math.max(0, total - left)} max={total} label="Rest progress" /></div>
      </div>
    </div>
  )
}
