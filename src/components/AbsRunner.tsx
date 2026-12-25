import { useEffect, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import { ABS_MOVES } from '../data/abs'
import { getExercise } from '../data/exercises'
import { AWAY, HOW, absAt, absPlace, awayAbs, backAbs, pauseAbs, resumeAbs, sideName, skipAbs, type AbsRun } from '../lib/abs'
import { beep, buzz, speak } from '../lib/audio'
import { useWakeLock } from '../lib/useWakeLock'
import { useStore } from '../store'
import Demo from './Demo'
import Icon from './Icon'
import { Button, ProgressBar, cx } from './ui'

const WORD = { ready: 'Get ready', rest: 'Rest', switch: 'Switch sides', work: 'Go' } as const

/** Full screen and hands-free: work, rest, next move, until all rounds are done. */
export default function AbsRunner({ run, onEnd }: { run: AbsRun; onEnd: () => void }) {
  const { prefs, setPrefs, setAbs } = useStore()
  const [now, setNow] = useState(() => Date.now()), last = useRef(now)
  const paused = run.pausedAt !== undefined, at = absAt(run, now), over = !at
  useWakeLock(!paused)
  const change = (f: (r: AbsRun, now: number) => AbsRun) => { const r = useStore.getState().abs, t = Date.now(); if (r) setAbs(f(r, t)); last.current = t; setNow(t) }

  // back after the app was closed: the clock stands where they left
  useEffect(() => {
    const r = useStore.getState().abs
    if (r) { const x = awayAbs(r, Date.now()); if (x !== r) setAbs(x) }
    const leave = () => { const y = useStore.getState().abs; if (document.visibilityState === 'hidden' && y && !y.pausedAt) setAbs({ ...y, seen: Date.now() }) }
    document.addEventListener('visibilitychange', leave)
    return () => document.removeEventListener('visibilitychange', leave)
  }, [setAbs])
  useEffect(() => {
    if (paused) return
    last.current = Date.now()
    const t = setInterval(() => {
      const n = Date.now(), r = useStore.getState().abs
      // the phone was asleep: nothing counts that they did not do
      if (r && !r.pausedAt && n - last.current > AWAY) setAbs({ ...r, pausedAt: last.current, seen: last.current })
      last.current = n
      setNow(n)
    }, 250)
    return () => clearInterval(t)
  }, [paused, setAbs])
  useEffect(() => { if (over) onEnd() }, [over, onEnd])

  const step = at && run.steps[at.i], ex = step && getExercise(step.id), side = step && sideName(step), move = step && ABS_MOVES[step.id]
  const place = at && absPlace(run.steps, at.i), newRound = at?.phase === 'rest' && !!place && place.round > 1 && place.move === 1
  const key = at ? `${at.i}-${at.phase}` : '', left = at?.left
  // say it once, when it starts
  const said = useRef('')
  useEffect(() => {
    if (!key || paused || said.current === key) return
    said.current = key
    const r = useStore.getState().abs
    if (r) setAbs({ ...r, seen: Date.now() })
    const [, phase] = key.split('-')
    if (phase === 'work') { if (prefs.beep) beep(1320, 400); buzz(250) } else if (prefs.beep) beep(660, 250)
    if (prefs.voice) speak(phase === 'work' ? 'Go' : phase === 'switch' ? `Switch. ${side}` : `${phase === 'ready' ? 'Get ready' : newRound ? `Round ${place.round - 1} done. Rest` : 'Rest'}. ${phase === 'ready' ? 'First' : 'Next'}, ${ex?.name}${side ? `, ${side}` : ''}`)
  }, [key, paused, prefs.beep, prefs.voice, ex?.name, side, newRound, place?.round, setAbs])
  useEffect(() => { if (!paused && prefs.beep && left && left <= 3) beep(880, 120) }, [left, paused, prefs.beep])

  const top = useRef<HTMLHeadingElement>(null)
  useEffect(() => { top.current?.focus() }, [])
  if (!at || !step || !ex || !move) return null
  const work = at.phase === 'work', next = run.steps[at.i + 1], clip = ex.demo?.type === 'clip'
  return createPortal(
    <div className="fixed inset-0 z-[100] safe-x flex flex-col overflow-y-auto bg-bg text-text" role="dialog" aria-modal="true" aria-label="Quick ab workout">
      <div className="border-b border-line bg-surface px-4 pb-3 pt-[max(0.75rem,env(safe-area-inset-top))]">
        <div className="mx-auto flex max-w-xl items-center justify-between gap-2">
          <p className="min-w-0 font-semibold">{run.name} <span className="whitespace-nowrap text-sm font-normal text-muted">{place ? `Round ${place.round} of ${place.rounds}, move ${place.move} of ${place.moves}` : `${at.i + 1} of ${run.steps.length}`}</span></p>
          <Button size="sm" variant="ghost" onClick={onEnd}>End</Button>
        </div>
        <div className="mx-auto max-w-xl"><ProgressBar value={at.i + (work ? 1 - at.left / at.of : 0)} max={run.steps.length} label="Progress" /></div>
      </div>
      <div className="mx-auto min-h-64 w-full max-w-xl flex-1 space-y-4 overflow-y-auto px-4 py-4">
        <div className={cx('rounded-3xl border p-4 text-center', work && !paused ? 'border-accent bg-accent text-accent-ink' : 'border-line bg-surface')}>
          <p className="text-lg font-bold" aria-live="polite">{paused ? 'Paused' : newRound ? `Round ${place.round - 1} done. Rest` : WORD[at.phase]}</p>
          <p role="timer" className="text-7xl font-extrabold tabular-nums">{at.left}</p>
          {work && <p className="font-semibold">{HOW[move.how]}</p>}
        </div>
        {paused && <p className="text-center font-semibold">Still going? Nothing counts while it is paused.</p>}
        <div>
          {!work && <p className="text-sm font-semibold text-muted">{at.i ? 'Next' : 'First'}</p>}
          <h1 ref={top} tabIndex={-1} className="text-2xl font-extrabold outline-none">{ex.name}{side ? <span className="text-accent"> · {side}</span> : null}</h1>
          {!clip && <ol className="mt-2 list-decimal space-y-1.5 pl-5">{ex.steps.map((s) => <li key={s}>{s}</li>)}</ol>}
        </div>
        {clip ? <Demo key={step.id} ex={ex} compact /> : <ul className="space-y-1">{ex.tips.map((t) => <li key={t} className="flex gap-2"><span aria-hidden className="text-accent">•</span><span>{t}</span></li>)}</ul>}
        {next && next.id !== step.id && <p className="text-sm text-muted">After this: {getExercise(next.id).name}</p>}
        <p className="text-sm text-muted">Stop when something hurts. Rest sooner when your back starts to sag or arch.</p>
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
