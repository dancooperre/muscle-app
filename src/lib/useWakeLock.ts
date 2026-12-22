import { useEffect, useState } from 'react'

type Sentinel = { release: () => Promise<void>; addEventListener: (t: string, f: () => void) => void }

/** Keeps the screen on while `on` is true, and asks again when the app comes back into view. */
export function useWakeLock(on: boolean): { supported: boolean; held: boolean } {
  const supported = typeof navigator !== 'undefined' && 'wakeLock' in navigator
  const [held, setHeld] = useState(false)
  useEffect(() => {
    if (!on || !supported) { setHeld(false); return }
    let sentinel: Sentinel | undefined
    let dead = false
    const ask = async () => {
      try {
        if (document.visibilityState !== 'visible') return
        const s = await (navigator as unknown as { wakeLock: { request: (t: 'screen') => Promise<Sentinel> } }).wakeLock.request('screen')
        if (dead) { void s.release(); return }
        sentinel = s
        setHeld(true)
        s.addEventListener('release', () => setHeld(false))
      } catch { setHeld(false) }
    }
    void ask()
    const onVis = () => { if (document.visibilityState === 'visible') void ask() }
    document.addEventListener('visibilitychange', onVis)
    return () => { dead = true; document.removeEventListener('visibilitychange', onVis); void sentinel?.release().catch(() => {}) }
  }, [on, supported])
  return { supported, held }
}
