import { useEffect, useRef, useState, type ReactNode } from 'react'
import { createPortal } from 'react-dom'
import { AWAY, absAt, absPlace, awayAbs, backAbs, pauseAbs, resumeAbs, skipAbs, type AbsRun, type AbsStep } from '../lib/abs'
import { beep, buzz, speak } from '../lib/audio'
import { useWakeLock } from '../lib/useWakeLock'
import { useStore } from '../store'
import Icon from './Icon'
import { Button, ProgressBar, cx } from './ui'

const WORD = { ready: 'Get ready', rest: 'Rest', switch: 'Switch sides', work: 'Go' }

/** What the screen shows for one step. */
export interface Showing { name: string; side?: string; how: string; body: ReactNode; /** numbered steps, right under the name */ steps?: string[] }

/** Full screen and hands-free: work, rest, next move, until all rounds are done. */
export default function Runner({ run, onEnd, label, get, set: setAbs, show, words, foot }: {
  run: AbsRun; onEnd: () => void; label: string
  /** the newest copy, and saving it. Both have to stay the same function. */
  get: () => AbsRun | undefined; set: (r: AbsRun) => void
  show: (s: AbsStep) => Showing; words?: Partial<typeof WORD>; foot: string
}) {
  const { prefs, setPrefs } = useStore(), W = { ...WORD, ...words }
  const [now, setNow] = useState(() => Date.now()), last = useRef(now)
  const paused = run.pausedAt !== undefined, at = absAt(run, now), over = !at
  useWakeLock(!paused)
  const change = (f: (r: AbsRun, now: number) => AbsRun) => { const r = get(), t = Date.now(); if (r) setAbs(f(r, t)); last.current = t; setNow(t) }

  // back after the app was closed: the clock stands where they left
  useEffect(() => {
    const r = get()
    if (r) { const x = awayAbs(r, Date.now()); if (x !== r) setAbs(x) }
    const leave = () => { const y = get(); if (document.visibilityState === 'hidden' && y && !y.pausedAt) setAbs({ ...y, seen: Date.now() }) }
    document.addEventListener('visibilitychange', leave)
    return () => document.removeEventListener('visibilitychange', leave)
  }, [get, setAbs])
  useEffect(() => {
    if (paused) return
    last.current = Date.now()
    const t = setInterval(() => {
      const n = Date.now(), r = get()
      // the phone was asleep: nothing counts that they did not do
      if (r && !r.pausedAt && n - last.current > AWAY) setAbs({ ...r, pausedAt: last.current, seen: last.current })
      last.current = n
      setNow(n)
    }, 250)
    return () => clearInterval(t)
  }, [paused, get, setAbs])
  useEffect(() => { if (over) onEnd() }, [over, onEnd])

  const step = at && run.steps[at.i], ex = step && show(step), side = ex?.side
  const place = at && absPlace(run.steps, at.i), newRound = at?.phase === 'rest' && !!place && place.round > 1 && place.move === 1
  const key = at ? `${at.i}-${at.phase}` : '', left = at?.left
  // say it once, when it starts
  const said = useRef('')
  useEffect(() => {
    if (!key || paused || said.current === key) return
    said.current = key
    const r = get()
    if (r) setAbs({ ...r, seen: Date.now() })
    const [, phase] = key.split('-')
    if (phase === 'work') { if (prefs.beep) beep(1320, 400); buzz(250) } else if (prefs.beep) beep(660, 250)
    if (prefs.voice) speak(phase === 'work' ? W.work : phase === 'switch' ? `Switch. ${side}` : `${phase === 'ready' ? 'Get ready' : newRound ? `Round ${place.round - 1} done. Rest` : W.rest}. ${phase === 'ready' ? 'First' : 'Next'}, ${ex?.name}${side ? `, ${side}` : ''}`)
  }, [key, paused, prefs.beep, prefs.voice, ex?.name, side, newRound, place?.round, get, setAbs, W.work, W.rest])
  useEffect(() => { if (!paused && prefs.beep && left && left <= 3) beep(880, 120) }, [left, paused, prefs.beep])

  const top = useRef<HTMLHeadingElement>(null)
  useEffect(() => { top.current?.focus() }, [])
  if (!at || !step || !ex) return null
  const work = at.phase === 'work', next = run.steps[at.i + 1]
  return createPortal(
    <div className="fixed inset-0 z-[100] safe-x flex flex-col overflow-y-auto bg-bg text-text" role="dialog" aria-modal="true" aria-label={label}>
      <div className="border-b border-line bg-surface px-4 pb-3 pt-[max(0.75rem,env(safe-area-inset-top))]">
        <div className="mx-auto flex max-w-xl items-center justify-between gap-2">
          <p className="min-w-0 font-semibold">{run.name} <span className="whitespace-nowrap text-sm font-normal text-muted">{place ? `Round ${place.round} of ${place.rounds}, move ${place.move} of ${place.moves}` : `${at.i + 1} of ${run.steps.length}`}</span></p>
          <Button size="sm" variant="ghost" onClick={onEnd}>End</Button>
        </div>
        <div className="mx-auto max-w-xl"><ProgressBar value={at.i + (work ? 1 - at.left / at.of : 0)} max={run.steps.length} label="Progress" /></div>
      </div>
      <div className="mx-auto min-h-64 w-full max-w-xl flex-1 space-y-4 overflow-y-auto px-4 py-4">
        <div className={cx('rounded-3xl border p-4 text-center', work && !paused ? 'border-accent bg-accent text-accent-ink' : 'border-line bg-surface')}>
          <p className="text-lg font-bold" aria-live="polite">{paused ? 'Paused' : newRound ? `Round ${place.round - 1} done. Rest` : W[at.phase]}</p>
          <p role="timer" className="text-7xl font-extrabold tabular-nums">{at.left}</p>
          {work && <p className="font-semibold">{ex.how}</p>}
        </div>
        {paused && <p className="text-center font-semibold">Still going? Nothing counts while it is paused.</p>}
        <div>
          {!work && <p className="text-sm font-semibold text-muted">{at.i ? 'Next' : 'First'}</p>}
          <h1 ref={top} tabIndex={-1} className="text-2xl font-extrabold outline-none">{ex.name}{side ? <span className="text-accent"> · {side}</span> : null}</h1>
          {ex.steps && <ol className="mt-2 list-decimal space-y-1.5 pl-5">{ex.steps.map((s) => <li key={s}>{s}</li>)}</ol>}
        </div>
        {ex.body}
        {next && next.id !== step.id && <p className="text-sm text-muted">After this: {show(next).name}</p>}
        <p className="text-sm text-muted">{foot}</p>
        <div className="flex flex-wrap gap-2">
          <Button size="sm" variant="secondary" aria-pressed={prefs.voice} onClick={() => setPrefs({ voice: !prefs.voice })}>Voice {prefs.voice ? 'on' : 'off'}</Button>
          <Button size="sm" variant="secondary" aria-pressed={prefs.beep} onClick={() => setPrefs({ beep: !prefs.beep })}>Beeps {prefs.beep ? 'on' : 'off'}</Button>
        </div>
      </div>
      <div className="border-t border-line bg-surface px-4 pb-[max(0.75rem,env(safe-area-inset-bottom))] pt-3">
        <div className="mx-auto grid max-w-xl grid-cols-[1fr_2fr_1fr] gap-2">
          <Button variant="secondary" className="px-2!" onClick={() => change(backAbs)}>Back</Button>
          <Button size="lg" className="px-2!" onClick={() => change(paused ? resumeAbs : pauseAbs)}>{paused && <Icon name="play" size={18} />}{paused ? 'Keep going' : 'Pause'}</Button>
          <Button variant="secondary" className="px-2!" onClick={() => change(skipAbs)}>Skip</Button>
        </div>
      </div>
    </div>, document.body)
}
