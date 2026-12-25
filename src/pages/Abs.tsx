import { useCallback, useEffect, useRef, useState } from 'react'
import { Navigate, useLocation, useNavigate } from 'react-router-dom'
import AbsRunner from '../components/AbsRunner'
import HealthCheck, { HealthWait } from '../components/HealthCheck'
import { Button, Card, LinkButton, Screen, Segmented, Why } from '../components/ui'
import { ABS_SOURCES, type AbsHard, type AbsWorkout } from '../data/abs'
import { getExercise } from '../data/exercises'
import { ABS_COUNTS, PACE, ROUNDS, ROUND_REST, absDone, absLevel, absList, absPool, absSteps, absToday, movesOf, paces, startAbs, stepsTime, type AbsCount } from '../lib/abs'
import { unlockAudio } from '../lib/audio'
import { mayStart } from '../lib/health'
import { fmtMinutes } from '../lib/blocks'
import { toast } from '../lib/toast'
import type { Profile } from '../lib/types'
import { ymd } from '../lib/week'
import { isComplete, useStore } from '../store'

export default function Abs() {
  const profile = useStore((s) => s.profile)
  return isComplete(profile) ? <Workouts p={profile} /> : <Navigate to="/quiz" replace />
}

const Link = ({ id }: { id: keyof typeof ABS_SOURCES }) => <a className="font-semibold text-accent underline" target="_blank" rel="noreferrer" href={ABS_SOURCES[id].url}>{ABS_SOURCES[id].name}</a>

/** Short ab workouts with no equipment. The button on Workout and Plan starts one right away, and all of them are here. */
function Workouts({ p }: { p: Profile }) {
  const { abs: run, setAbs, endAbs, logs, prefs, setPrefs, health } = useStore()
  const nav = useNavigate(), go = !!(useLocation().state as { go?: boolean } | null)?.go
  const [ask, setAsk] = useState<AbsWorkout>(), [mins, setDone] = useState<number>(), [all, setAll] = useState(false)
  const body = { equipment: p.equipment ?? [], gear: p.gear, injuries: p.injuries ?? [] }
  const hard = absLevel(p, prefs.abs?.pace), count = prefs.abs?.count
  const done = absDone(logs), today = ymd(new Date()), had = done.filter((l) => l.date === today).length
  const best = absToday(done.length, hard, body), list = absList(done.length, hard, body), pool = absPool(hard, body)
  const stepsOf = (w: AbsWorkout) => absSteps(movesOf(w, hard, body).slice(0, count), hard)

  /** The moves of one round, and how many more there are with all of them. */
  const inIt = (w: AbsWorkout) => { const ids = [...new Set(stepsOf(w).map((s) => s.id))]; return { ids, more: movesOf(w, hard, body).length - ids.length } }
  const begin = (w: AbsWorkout) => { setDone(undefined); setAsk(undefined); setAbs(startAbs(w.name, stepsOf(w), Date.now())) }
  const start = (w: AbsWorkout) => { unlockAudio(); if (mayStart(health, today)) begin(w); else setAsk(w) }
  // the button was tapped somewhere else: it starts by itself, once
  const first = useRef(true)
  useEffect(() => {
    if (!first.current) return
    first.current = false
    if (go) { nav('/abs', { replace: true }); if (!useStore.getState().abs) start(best) }
  })
  const end = useCallback(() => {
    if (!useStore.getState().abs) return
    const m = endAbs(Date.now())
    setDone(m)
    toast(m ? `Saved. ${m} ${m === 1 ? 'minute' : 'minutes'} of abs.` : 'Stopped. Under a minute is not saved.')
  }, [endAbs])

  return (
    <Screen title="Quick ab workout" subtitle="No equipment, any time" action={<LinkButton to="/workout" size="sm" icon="back">Workout</LinkButton>}>
      {run && <AbsRunner run={run} onEnd={end} />}
      {ask && <HealthCheck minor={p.age < 18} onOk={() => begin(ask)} onClose={() => setAsk(undefined)} />}
      <HealthWait />
      {mins !== undefined && (
        <Card tone="hero">
          <p className="text-lg font-extrabold">Done. {mins} {mins === 1 ? 'minute' : 'minutes'} of abs.</p>
          <p className="mt-1 text-sm">{done.length === 1 ? 'That was your first one.' : `That makes ${done.length} in all.`} It is in your log, and your week stays the same.</p>
          <LinkButton to="/plan" block className="mt-3">Back to my plan</LinkButton>
        </Card>
      )}
      <Card tone={mins === undefined ? 'hero' : 'default'} help="absnow">
        <p className="text-sm font-semibold text-accent">{had ? 'Another one' : 'Ready for you'}</p>
        <h2 className="text-xl font-extrabold">{best.name}</h2>
        <p className="mt-1 text-sm text-muted">{best.why}</p>
        <p className="mt-2 text-sm font-semibold">{ROUNDS} rounds, with a rest after each one</p>
        <Moves {...inIt(best)} />
        <Button size="lg" block className="mt-4" icon="play" onClick={() => start(best)}>Start, {fmtMinutes(stepsTime(stepsOf(best)))}</Button>
        {had > 1 && <p className="mt-2 text-sm">You did {had} today. Your abs need rest too, so tomorrow is fine.</p>}
        <div className="mt-4 space-y-3">
          <div><p className="mb-1 text-sm font-semibold">How many moves in a round?</p><Segmented label="How many moves" value={String(count ?? 'all')} onChange={(v) => setPrefs({ abs: { ...prefs.abs, count: v === 'all' ? undefined : Number(v) as AbsCount } })} options={[...ABS_COUNTS.map((n) => ({ v: String(n), label: `${n} moves` })), { v: 'all', label: 'All' }]} /></div>
          <div><p className="mb-1 text-sm font-semibold">How hard?</p><Segmented label="How hard" value={String(hard)} onChange={(v) => setPrefs({ abs: { ...prefs.abs, pace: Number(v) as AbsHard } })} options={paces(p).map((x) => ({ v: String(x), label: PACE[x].label }))} /></div>
        </div>
        <Why>Every move once, then {ROUND_REST} seconds of rest, {ROUNDS} rounds in all. Each move is {PACE[hard].work} seconds of work with {PACE[hard].rest} to get to the next one. Short holds with good form work better than one long one, so that is how it is built. Moves that are too hard or bother a sore spot are replaced by easier ones. Two to four times a week is plenty. It is an extra, so it does not count as one of your planned workouts.</Why>
      </Card>

      <h2 className="mt-6 text-lg font-bold">All ab workouts</h2>
      {list.map((w) => (
        <Card key={w.id}>
          <div className="flex items-start justify-between gap-3">
            <div className="min-w-0"><h3 className="font-bold">{w.name}</h3><p className="text-sm text-muted">{w.why}</p></div>
            <Button size="sm" className="shrink-0" aria-label={`Start ${w.name}`} onClick={() => start(w)}>Start</Button>
          </div>
          <Moves {...inIt(w)} />
          {w.hard > hard && <p className="mt-2 text-sm text-muted">This one is for a harder level, so some moves are easier ones for you.</p>}
          {w.from.length > 0 && <p className="mt-2 text-sm text-muted">Based on {w.from.map((s, i) => <span key={s}>{i > 0 && ' and '}<Link id={s} /></span>)}.</p>}
        </Card>
      ))}
      <Card>
        <h2 className="font-bold">All {pool.length} moves for you</h2>
        <p className="mt-1 text-sm text-muted">Tap one to see how it goes.</p>
        <Moves ids={all ? pool : pool.slice(0, 8)} />
        {pool.length > 8 && <Button size="sm" variant="ghost" aria-expanded={all} onClick={() => setAll(!all)}>{all ? 'Show less' : 'Show all'}</Button>}
      </Card>
    </Screen>
  )
}

const Moves = ({ ids, more }: { ids: string[]; more?: number }) => (
  <><ul className="mt-3 flex flex-wrap gap-2">{ids.map((id) => <li key={id}><LinkButton to={`/exercises/${id}`} size="sm" className="px-3! font-medium!">{getExercise(id).name}</LinkButton></li>)}</ul>{!!more && <p className="mt-2 text-sm text-muted">{more} more when you pick All.</p>}</>
)
