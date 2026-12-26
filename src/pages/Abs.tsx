import { useCallback, useEffect, useRef, useState } from 'react'
import { Navigate, useLocation, useNavigate, useSearchParams } from 'react-router-dom'
import AbsEditor, { PacePick } from '../components/AbsEditor'
import AbsRunner from '../components/AbsRunner'
import HealthCheck, { HealthWait } from '../components/HealthCheck'
import { Sheet } from '../components/food'
import { Button, Card, Chip, LinkButton, Screen, Segmented, Why } from '../components/ui'
import { ABS_SOURCES, ABS_TAGS, type AbsTag, type AbsWorkout } from '../data/abs'
import { getExercise } from '../data/exercises'
import { ABS_COUNTS, PACE, ROUNDS, ROUND_REST, absDone, absLevel, absList, absPool, absSteps, absToday, movesOf, paces, startAbs, stepsTime, type AbsCount } from '../lib/abs'
import { unlockAudio } from '../lib/audio'
import { mayStart } from '../lib/health'
import { fmtMinutes } from '../lib/blocks'
import { absCaution, absTouched, ownMoves, type AbsDraft, type MyAbs } from '../lib/myabs'
import { toast } from '../lib/toast'
import type { Profile } from '../lib/types'
import { ymd } from '../lib/week'
import { isComplete, useStore } from '../store'

export default function Abs() {
  const profile = useStore((s) => s.profile)
  return isComplete(profile) ? <Workouts p={profile} /> : <Navigate to="/quiz" replace />
}

const Link = ({ id }: { id: keyof typeof ABS_SOURCES }) => <a className="font-semibold text-accent underline" target="_blank" rel="noreferrer" href={ABS_SOURCES[id].url}>{ABS_SOURCES[id].name}</a>

const FEW = 6
/** Short ab workouts with no equipment. The button on Workout and Plan starts one right away, and all of them are here. */
function Workouts({ p }: { p: Profile }) {
  const { abs: run, setAbs, endAbs, logs, prefs, setPrefs, health, myAbs, setMyAbs, absDraft: draft, setAbsDraft } = useStore()
  const nav = useNavigate(), [q] = useSearchParams(), editing = q.has('edit'), go = !!(useLocation().state as { go?: boolean } | null)?.go
  const [ask, setAsk] = useState<() => void>(), [mins, setDone] = useState<number>(), [all, setAll] = useState(false)
  const [tag, setTag] = useState<AbsTag>(), [every, setEvery] = useState(false), [sure, setSure] = useState<string>(), [wait, setWait] = useState<AbsDraft>()
  const body = { equipment: p.equipment ?? [], gear: p.gear, injuries: p.injuries ?? [] }
  const hard = absLevel(p, prefs.abs?.pace), count = prefs.abs?.count
  const done = absDone(logs), today = ymd(new Date()), had = done.filter((l) => l.date === today).length
  const best = absToday(done.length, hard, body), list = absList(done.length, hard, body), pool = absPool(hard, body)
  const stepsOf = (w: AbsWorkout) => absSteps(movesOf(w, hard, body).slice(0, count), hard)

  /** The moves of one round, and how many more there are with all of them. */
  const inIt = (w: AbsWorkout) => { const ids = [...new Set(stepsOf(w).map((s) => s.id))]; return { ids, more: movesOf(w, hard, body).length - ids.length } }
  const go3 = (name: string, moves: string[]) => {
    const begin = () => { setDone(undefined); setAsk(undefined); setAbs(startAbs(name, absSteps(moves, hard), Date.now())); if (editing) nav('/abs', { replace: true }) }
    unlockAudio()
    if (mayStart(health, today)) begin(); else setAsk(() => begin)
  }
  const start = (w: AbsWorkout) => go3(w.name, movesOf(w, hard, body).slice(0, count))
  /** Open it to change it. Something they did not save yet is never thrown away without asking. */
  const edit = (d: AbsDraft, sureNow = false) => {
    if (!sureNow && draft && absTouched(draft, myAbs)) { setWait(d); return }
    setWait(undefined); setAbsDraft(d); nav('/abs?edit=1')
  }
  const change = (w: AbsWorkout) => { const m = movesOf(w, hard, body); edit({ base: w.name, name: '', moves: m, was: m }) }
  const changeMine = (w: MyAbs) => { const m = ownMoves(w.moves, p); edit({ id: w.id, name: w.name, moves: m, was: m }) }
  const open = draft && absTouched(draft, myAbs) ? draft : undefined
  const list2 = tag ? list.filter((w) => w.tag === tag) : list, shown = every || tag ? list2 : list2.slice(0, FEW)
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

  const pace = <PacePick value={hard} options={paces(p)} onChange={(v) => setPrefs({ abs: { ...prefs.abs, pace: v } })} />
  const check = ask && <HealthCheck minor={p.age < 18} onOk={ask} onClose={() => setAsk(undefined)} />
  if (editing) return draft ? <>{check}<AbsEditor d={draft} p={p} hard={hard} body={body} pace={pace} onStart={go3} onLeave={() => nav('/abs', { replace: true })} /></> : <Navigate to="/abs" replace />
  return (
    <Screen title="Quick ab workout" subtitle="No equipment, any time" action={<LinkButton to="/workout" size="sm" icon="back">Workout</LinkButton>}>
      {run && <AbsRunner run={run} onEnd={end} />}
      {check}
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
        <Button block variant="secondary" icon="swap" className="mt-2" onClick={() => change(best)}>Change the moves</Button>
        {had > 1 && <p className="mt-2 text-sm">You did {had} today. Your abs need rest too, so tomorrow is fine.</p>}
        <div className="mt-4 space-y-3">
          <div><p className="mb-1 text-sm font-semibold">How many moves in a round?</p><Segmented label="How many moves" value={String(count ?? 'all')} onChange={(v) => setPrefs({ abs: { ...prefs.abs, count: v === 'all' ? undefined : Number(v) as AbsCount } })} options={[...ABS_COUNTS.map((n) => ({ v: String(n), label: `${n} moves` })), { v: 'all', label: 'All' }]} /></div>
          {pace}
        </div>
        <Why>Every move once, then {ROUND_REST} seconds of rest, {ROUNDS} rounds in all. Each move is {PACE[hard].work} seconds of work with {PACE[hard].rest} to get to the next one. Short holds with good form work better than one long one, so that is how it is built. Moves that are too hard or bother a sore spot are replaced by easier ones. Two to four times a week is plenty. It is an extra, so it does not count as one of your planned workouts.</Why>
      </Card>

      {wait && open && (
        <Sheet title={`${open.name.trim() || (open.base ? `Your changes to ${open.base}` : 'Your own mix')}: not saved yet`} onClose={() => setWait(undefined)}>
          <p className="text-sm text-muted">Finish that one first, or drop it and go on.</p>
          <div className="grid gap-2"><Button block onClick={() => nav('/abs?edit=1')}>Go back to it</Button><Button block variant="secondary" onClick={() => edit(wait, true)}>Drop it and go on</Button><Button block variant="ghost" onClick={() => setWait(undefined)}>Not now</Button></div>
        </Sheet>
      )}
      <section aria-label="My ab workouts" className="space-y-4">
        <h2 className="mt-6 text-lg font-bold">My ab workouts</h2>
        {open && !wait && <Card tone="hero"><p className="font-bold">{open.name.trim() || (open.base ? `Your changes to ${open.base}` : 'Your own mix')}</p><p className="mt-1 text-sm text-muted">Not saved yet.</p><Button block className="mt-3" onClick={() => nav('/abs?edit=1')}>Go on and save it</Button></Card>}
        {myAbs.map((w) => {
          const ids = ownMoves(w.moves, p), sore = ids.filter((id) => absCaution(id, body))
          return (
            <Card key={w.id}>
              <div className="flex items-start justify-between gap-3">
                <div className="min-w-0"><h3 className="break-words font-bold">{w.name}</h3><p className="text-sm text-muted">{ids.length} {ids.length === 1 ? 'move' : 'moves'}, {ROUNDS} rounds, {fmtMinutes(stepsTime(absSteps(ids, hard)))}</p></div>
                <Button size="sm" className="shrink-0" aria-label={`Start ${w.name}`} onClick={() => go3(w.name, ids)}>Start</Button>
              </div>
              <Moves ids={ids} />
              {sore.length > 0 && <p className="mt-2 text-sm">{sore.map((id) => getExercise(id).name).join(', ')} can bother a sore spot of yours. Swap {sore.length === 1 ? 'it' : 'them'} under Edit.</p>}
              {sure === w.id ? (
                <div className="mt-3 space-y-2"><p className="text-sm font-semibold">Delete {w.name}? What you already did stays in your log.</p><Button block variant="danger" onClick={() => { setMyAbs((l) => l.filter((x) => x.id !== w.id)); if (draft?.id === w.id) setAbsDraft(undefined); setSure(undefined); toast(`${w.name} is deleted.`) }}>Yes, delete it</Button><Button block variant="ghost" onClick={() => setSure(undefined)}>Keep it</Button></div>
              ) : <div className="mt-3 flex flex-wrap gap-2"><Button size="sm" variant="secondary" icon="edit" aria-label={`Edit ${w.name}`} onClick={() => changeMine(w)}>Edit</Button><Button size="sm" variant="ghost" aria-label={`Delete ${w.name}`} onClick={() => setSure(w.id)}>Delete</Button></div>}
            </Card>
          )
        })}
        {!myAbs.length && !open && <p className="text-sm text-muted">Pick your own moves, or change one of the workouts below, and save it under a name.</p>}
        <Button block variant="secondary" icon="plus" onClick={() => edit({ name: '', moves: [], was: [] })}>Make your own</Button>
      </section>

      <h2 className="mt-6 text-lg font-bold">All ab workouts</h2>
      <div className="flex flex-wrap gap-2" role="group" aria-label="Kind of ab workout"><Chip on={!tag} onClick={() => setTag(undefined)}>All {list.length}</Chip>{(Object.keys(ABS_TAGS) as AbsTag[]).map((k) => <Chip key={k} on={tag === k} onClick={() => setTag(tag === k ? undefined : k)}>{ABS_TAGS[k]}</Chip>)}</div>
      {shown.map((w) => (
        <Card key={w.id}>
          <div className="flex items-start justify-between gap-3">
            <div className="min-w-0"><h3 className="font-bold">{w.name}</h3><p className="text-sm text-muted">{w.why}</p></div>
            <Button size="sm" className="shrink-0" aria-label={`Start ${w.name}`} onClick={() => start(w)}>Start</Button>
          </div>
          <Moves {...inIt(w)} />
          {w.hard > hard && <p className="mt-2 text-sm text-muted">This one is for a harder level, so some moves are easier ones for you.</p>}
          {w.from.length > 0 && <p className="mt-2 text-sm text-muted">Based on {w.from.map((s, i) => <span key={s}>{i > 0 && ' and '}<Link id={s} /></span>)}.</p>}
          <Button size="sm" variant="secondary" icon="swap" className="mt-3" aria-label={`Change ${w.name}`} onClick={() => change(w)}>Change the moves</Button>
        </Card>
      ))}
      {shown.length < list2.length && <Button block variant="secondary" onClick={() => setEvery(true)}>Show all {list2.length} ab workouts</Button>}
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
