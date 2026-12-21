import { useEffect, useState } from 'react'
import { btnGhost } from './ui'

/** Counts down to a saved end time, so a reload or closed tab does not lose it. */
export default function RestTimer({ endsAt, onSkip, onAdd }: { endsAt?: number; onSkip: () => void; onAdd: () => void }) {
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
    <div role="timer" aria-live="off" className="sticky top-2 z-10 flex items-center justify-between gap-3 rounded-2xl border border-accent bg-bg/95 p-3 shadow-lg backdrop-blur">
      <div>
        <p className="text-xs uppercase tracking-widest text-muted">{left > 0 ? 'Rest' : 'Rest over'}</p>
        <p className="text-3xl font-extrabold tabular-nums text-accent">{mm}:{ss}</p>
      </div>
      <div className="flex gap-2">
        <button className={btnGhost} onClick={onAdd}>+30s</button>
        <button className={btnGhost} onClick={onSkip}>{left > 0 ? 'Skip' : 'Dismiss'}</button>
      </div>
    </div>
  )
}
