import { useCallback, useEffect, useRef, useState, type ReactNode, type RefObject } from 'react'
import { Navigate, useLocation, useNavigate, useSearchParams } from 'react-router-dom'
import AbsEditor, { PacePick } from '../components/AbsEditor'
import AbsRunner from '../components/AbsRunner'
import HealthCheck, { HealthWait } from '../components/HealthCheck'
import { Fold } from '../components/Simple'
import { STEP } from '../lib/simple'
import { Sheet } from '../components/food'
import { Button, Card, Chip, LinkButton, Screen, Segmented, Why } from '../components/ui'
import { ABS_SOURCES, LEVEL_NAME, type AbsHard, type AbsWorkout } from '../data/abs'
import { getExercise } from '../data/exercises'
import { ABS_COUNTS, PACE, ROUNDS, ROUND_REST, absDone, absLevel, absList, absPool, absSteps, movesOf, paces, startAbs, stepsTime, type AbsCount } from '../lib/abs'
import { ABS_SORTS, filterAbs, groupAbs, groupsIn, mainPart, partsText, showAbs, type AbsSort, type AbsView } from '../lib/absgroups'
import { PLENTY, absCounts, absPicks, type AbsPick } from '../lib/abspick'
import { unlockAudio } from '../lib/audio'
import { mayStart } from '../lib/health'
import { trainedDays } from '../lib/history'
import { fmtMinutes } from '../lib/blocks'
import { absCaution, absTouched, ownMoves, type AbsDraft, type MyAbs } from '../lib/myabs'
import { dayTitle } from '../lib/plan'
import { toast } from '../lib/toast'
import type { Profile } from '../lib/types'
import { groupsOfDay, planWeek, weekKey, ymd } from '../lib/week'
import { weekArgs } from '../lib/weekargs'
import { isComplete, useStore } from '../store'

export default function Abs() {
  const profile = useStore((s) => s.profile)
  return isComplete(profile) ? <Workouts p={profile} /> : <Navigate to="/quiz" replace />
}

const Link = ({ id }: { id: keyof typeof ABS_SOURCES }) => <a className="font-semibold text-accent underline" target="_blank" rel="noreferrer" href={ABS_SOURCES[id].url}>{ABS_SOURCES[id].name}</a>

/** What is on their plan today, for the recommendations. The same week as on Plan and Workout. */
function usePicks(p: Profile, hard: AbsHard, body: Parameters<typeof absPicks>[4]): AbsPick[] {
  const s = useStore(), now = new Date(), today = ymd(now), key = weekKey(now)
  const day = planWeek({ ...weekArgs(s, key), profile: p, baseKcal: 0, baseProtein: 0 }).days.find((d) => d.date === today)!
  const trained = trainedDays(s).has(today), rest = day.focus === 'Rest'
  return absPicks(p, { groups: groupsOfDay(day), title: dayTitle(day), done: !!day.doneBy || (!rest && trained), other: rest && trained, check: s.checks[today], hour: now.getHours(), ...absCounts(s.logs, today) }, absDone(s.logs).length, hard, body)
}

/** Everything for quick abs in one place: what fits them today, their own, and all of ours. The button on Workout and Plan starts the first one right away. */
function Workouts({ p }: { p: Profile }) {
  const { abs: run, setAbs, endAbs, logs, prefs, setPrefs, health, myAbs, setMyAbs, absDraft: draft, setAbsDraft } = useStore()
  const nav = useNavigate(), [q, setQ] = useSearchParams(), editing = q.has('edit'), go = !!(useLocation().state as { go?: boolean } | null)?.go
  const [ask, setAsk] = useState<() => void>(), [mins, setDone] = useState<number>(), [all, setAll] = useState(false), [shown, setShown] = useState<string>()
  const [more, setMore] = useState(false), [sure, setSure] = useState<string>(), [wait, setWait] = useState<AbsDraft>()
  const body = { equipment: p.equipment ?? [], gear: p.gear, injuries: p.injuries ?? [] }
  const hard = absLevel(p, prefs.abs?.pace), count = prefs.abs?.count
  const done = absDone(logs), today = ymd(new Date()), { had, week } = absCounts(logs, today)
  const picks = usePicks(p, hard, body), list = absList(done.length, hard, body), pool = absPool(hard, body)
  const top = useRef<HTMLElement>(null), own = useRef<HTMLElement>(null), every = useRef<HTMLElement>(null)
  /** `at` is the pace: easier than theirs on a rough day. */
  const stepsOf = (w: AbsWorkout, at = hard) => absSteps(movesOf(w, at, body).slice(0, count), at)

  /** The moves of one round, and how many more there are with all of them. */
  const inIt = (w: AbsWorkout, at = hard) => { const ids = [...new Set(stepsOf(w, at).map((s) => s.id))]; return { ids, more: movesOf(w, at, body).length - ids.length } }
  const go3 = (name: string, moves: string[], at = hard) => {
    const begin = () => { setDone(undefined); setAsk(undefined); setAbs(startAbs(name, absSteps(moves, at), Date.now())); if (editing) nav('/abs', { replace: true }) }
    unlockAudio()
    if (mayStart(health, today)) begin(); else setAsk(() => begin)
  }
  const start = (w: AbsWorkout, at = hard) => go3(w.name, movesOf(w, at, body).slice(0, count), at)
  /** Open it to change it. Something they did not save yet is never thrown away without asking. */
  const edit = (d: AbsDraft, sureNow = false) => {
    if (!sureNow && draft && absTouched(draft, myAbs)) { setWait(d); return }
    setWait(undefined); setAbsDraft(d); nav('/abs?edit=1')
  }
  const change = (w: AbsWorkout, at = hard) => { const m = movesOf(w, at, body); edit({ base: w.name, name: '', moves: m, was: m }) }
  const changeMine = (w: MyAbs) => { const m = ownMoves(w.moves, p); edit({ id: w.id, name: w.name, moves: m, was: m }) }
  const open = draft && absTouched(draft, myAbs) ? draft : undefined
  // what they picked is in the address, so Back from a move brings them to the same list
  const got = (k: 'part' | 'level' | 'style') => { const v = q.get(k); return groupsIn(k).some((g) => g.id === v) ? v! : undefined }
  const f = { part: got('part'), level: got('level'), style: got('style') }, by = q.get('sort') ?? '', sort: AbsSort = by in ABS_SORTS ? by as AbsSort : 'easy'
  const pick = (k: 'part' | 'level' | 'style' | 'sort', v?: string) => setQ((old) => { const n = new URLSearchParams(old); if (v) n.set(k, v); else n.delete(k); return n }, { replace: true })
  const groups = showAbs(list, f, sort, (w) => stepsTime(stepsOf(w))), found = groups.reduce((n, g) => n + g.list.length, 0)
  const picked = (['part', 'level', 'style'] as const).flatMap((k) => groupsIn(k).filter((g) => g.id === f[k]).map((g) => g.name)).join(', ')
  /** What it works, its level and how long it takes. */
  const works = (w: AbsWorkout, at?: AbsHard) => <><p className="text-sm font-semibold text-accent">{partsText(movesOf(w, at ?? hard, body), mainPart(w))}</p><p className="text-sm text-muted">{LEVEL_NAME[w.level]} · {fmtMinutes(stepsTime(stepsOf(w, at)))}</p></>
  // the button was tapped somewhere else: it starts by itself, once
  const first = useRef(true)
  useEffect(() => {
    if (!first.current) return
    first.current = false
    if (go) { nav('/abs', { replace: true }); if (!useStore.getState().abs) start(picks[0].w, picks[0].pace) }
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
  const absCard = (w: AbsWorkout) => (
            <Card key={w.id}>
              <div className="flex items-start justify-between gap-3">
                <div className="min-w-0"><h4 className="font-bold">{w.name}</h4>{works(w)}<p className="mt-1 text-sm text-muted">{w.why}</p></div>
                <Button size="sm" className="shrink-0" aria-label={`Start ${w.name}`} onClick={() => start(w)}>Start</Button>
              </div>
              <Moves {...inIt(w)} />
              {w.hard > hard && <p className="mt-2 text-sm text-muted">This one is for a harder level, so some moves are easier ones for you.</p>}
              {w.from.length > 0 && <p className="mt-2 text-sm text-muted">Moves from {w.from.map((s, i) => <span key={s}>{i > 0 && (i === w.from.length - 1 ? ' and ' : ', ')}<Link id={s} /></span>)}.</p>}
              <Button size="sm" variant="secondary" icon="swap" className="mt-3" aria-label={`Change ${w.name}`} onClick={() => change(w)}>Change the moves</Button>
            </Card>
  )
  return (
    <Screen title="Quick abs workout options" subtitle="No equipment, any time" action={<LinkButton to="/workout" size="sm" icon="back">Workout</LinkButton>}>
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
      <nav aria-label="On this page" className="flex flex-wrap gap-2">
        <Jump to={top}>For you</Jump><Jump to={own}>Create your own</Jump><Jump to={every}>All {list.length}</Jump>
      </nav>

      <section ref={top} aria-label="Recommended for you" className="scroll-mt-4 space-y-4">
        <div><h2 className="text-lg font-bold">Recommended for you</h2><p className="text-sm text-muted">Picked from our own ab workouts, to go with your plan today.</p></div>
        {week >= PLENTY ? <p className="text-sm">You did abs {week} times in the last 7 days. That is plenty, so a day off is fine.</p> : had > 1 && <p className="text-sm">You did {had} today. Your abs need rest too, so tomorrow is fine.</p>}
        {picks.map(({ w, why, pace: at }, i) => (
          <Card key={w.id} tone={!i && mins === undefined ? 'hero' : 'default'} help={i ? undefined : 'absnow'}>
            {!i && <p className="text-sm font-semibold text-accent">Best for today</p>}
            <h3 className={i ? 'font-bold' : 'text-xl font-extrabold'}>{w.name}</h3>
            {works(w, at)}
            <p className="mt-1 text-sm">{why}</p>
            <Moves {...inIt(w, at)} />
            <Button size={i ? 'md' : 'lg'} variant={i ? 'secondary' : 'primary'} block className="mt-4" icon="play" aria-label={`Start ${w.name}, recommended`} onClick={() => start(w, at)}>Start, {fmtMinutes(stepsTime(stepsOf(w, at)))}</Button>
            <Button block size="sm" variant="ghost" icon="swap" className="mt-2" aria-label={`Change ${w.name}, recommended`} onClick={() => change(w, at)}>Change the moves</Button>
          </Card>
        ))}
      </section>

      <Card>
        <h2 className="font-bold">How long and how hard</h2>
        <p className="mt-1 text-sm text-muted">{ROUNDS} rounds, with a rest after each one.</p>
        <div className="mt-3 space-y-3">
          <div><p className="mb-1 text-sm font-semibold">How many moves in a round?</p><Segmented label="How many moves" value={String(count ?? 'all')} onChange={(v) => setPrefs({ abs: { ...prefs.abs, count: v === 'all' ? undefined : Number(v) as AbsCount } })} options={[...ABS_COUNTS.map((n) => ({ v: String(n), label: `${n} moves` })), { v: 'all', label: 'All' }]} /></div>
          {pace}
          {picks[0].pace && picks[0].pace < hard && <p className="text-sm text-muted">The ones recommended today go at the {PACE[picks[0].pace].label.toLowerCase()} pace.</p>}
        </div>
        <Why>Every move once, then {ROUND_REST} seconds of rest, {ROUNDS} rounds in all. Each move is {PACE[hard].work} seconds of work with {PACE[hard].rest} to get to the next one. Short holds with good form work better than one long one, so that is how it is built. Moves that are too hard or bother a sore spot are replaced by easier ones. Two to four times a week is plenty. It is an extra, so it does not count as one of your planned workouts.</Why>
      </Card>

      {wait && open && (
        <Sheet title={`${open.name.trim() || (open.base ? `Your changes to ${open.base}` : 'Your own mix')}: not saved yet`} onClose={() => setWait(undefined)}>
          <p className="text-sm text-muted">Finish that one first, or drop it and go on.</p>
          <div className="grid gap-2"><Button block onClick={() => nav('/abs?edit=1')}>Go back to it</Button><Button block variant="secondary" onClick={() => edit(wait, true)}>Drop it and go on</Button><Button block variant="ghost" onClick={() => setWait(undefined)}>Not now</Button></div>
        </Sheet>
      )}
      <section ref={own} aria-label="Create your own" className="scroll-mt-4 space-y-4">
        <div className="mt-6"><h2 className="text-lg font-bold">Create your own</h2><p className="text-sm text-muted">Pick your own moves, or change any of ours, and save it under a name. It stays here.</p></div>
        <Button block icon="plus" onClick={() => edit({ name: '', moves: [], was: [] })}>Create your own</Button>
        {open && !wait && <Card tone="hero"><p className="font-bold">{open.name.trim() || (open.base ? `Your changes to ${open.base}` : 'Your own mix')}</p><p className="mt-1 text-sm text-muted">Not saved yet.</p><Button block className="mt-3" onClick={() => nav('/abs?edit=1')}>Go on and save it</Button></Card>}
        {myAbs.map((w) => {
          const ids = ownMoves(w.moves, p), sore = ids.filter((id) => absCaution(id, body))
          return (
            <Card key={w.id}>
              <div className="flex items-start justify-between gap-3">
                <div className="min-w-0"><h3 className="break-words font-bold">{w.name}</h3><p className="text-sm font-semibold text-accent">{partsText(ids)}</p><p className="text-sm text-muted">{ids.length} {ids.length === 1 ? 'move' : 'moves'}, {ROUNDS} rounds, {fmtMinutes(stepsTime(absSteps(ids, hard)))}</p></div>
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
      </section>

      <section ref={every} aria-label="All ab workouts" className="scroll-mt-4 space-y-4">
      <h2 className="mt-6 text-lg font-bold">All ab workouts</h2>
      <p className="text-sm text-muted">Pick a body part, a level, or both together.</p>
      <div className="space-y-4">
        <Pick label="Body part" view="part" list={filterAbs(list, { level: f.level, style: f.style })} value={f.part} onChange={(v) => pick('part', v)} />
        <Pick label="Level" view="level" list={filterAbs(list, { part: f.part, style: f.style })} value={f.level} onChange={(v) => pick('level', v)} />
        {more || f.style ? <Pick label="Style" view="style" list={filterAbs(list, { part: f.part, level: f.level })} value={f.style} onChange={(v) => pick('style', v)} /> : <Button size="sm" variant="ghost" onClick={() => setMore(true)}>Pick a style too</Button>}
        <div><p className="mb-1 text-sm font-semibold">Sort by</p><Segmented label="Sort by" value={sort} onChange={(v) => pick('sort', v === 'easy' ? undefined : v)} options={(Object.keys(ABS_SORTS) as AbsSort[]).map((v) => ({ v, label: ABS_SORTS[v] }))} /></div>
      </div>
      <div className="flex flex-wrap items-center justify-between gap-2" role="status"><p className="font-semibold">{found} {found === 1 ? 'workout' : 'workouts'}{picked && `: ${picked}`}</p>{picked && <Button size="sm" variant="ghost" onClick={() => setQ({}, { replace: true })}>Show all</Button>}</div>
      {!found && <p className="text-sm">Nothing fits all of these together. Take one off, or tap Show all.</p>}
      {(sort === 'short' || sort === 'long') && count && <p className="text-sm text-muted">You picked {count} moves a round, so they are all shorter. Pick All under How long and how hard for the full ones.</p>}
      {!f.part && <p className="text-sm text-muted">Every ab workout works your whole middle. The body part says where you feel it most.</p>}
      {STEP.parts ? groups.map((g) => <Fold key={`${g.id}${groups.length === 1}`} start={groups.length === 1} keep={`abs-${g.id}`} title={g.name} note={`${g.list.length} ${g.list.length === 1 ? 'workout' : 'workouts'}. ${g.hint}`}><ul className="space-y-2">{g.list.map((w) => (
        <li key={w.id}>{shown === w.id ? absCard(w) : <div className="flex items-center gap-2 rounded-2xl border border-line bg-surface pr-3">
          <button type="button" aria-expanded={false} onClick={() => setShown(w.id)} className="min-h-14 min-w-0 flex-1 py-2 pl-4 text-left"><span className="block font-semibold">{w.name}</span><span className="block text-sm text-muted">{partsText(movesOf(w, hard, body), mainPart(w))}</span></button>
          <Button size="sm" className="shrink-0" aria-label={`Start ${w.name}`} onClick={() => start(w)}>Start</Button>
        </div>}</li>
      ))}</ul></Fold>) : groups.map((g) => (
        <section key={g.id} aria-label={g.name} className="space-y-3">
          <div className="pt-2"><h3 className="text-base font-extrabold text-accent">{g.name}</h3><p className="text-sm text-muted">{g.hint}</p></div>
          {g.list.map(absCard)}
        </section>
      ))}
      </section>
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

/** One row of choices, each with how many there are together with what they picked in the other rows. */
const Pick = ({ label, view, list, value, onChange }: { label: string; view: AbsView; list: AbsWorkout[]; value?: string; onChange: (v?: string) => void }) => (
  <div><p className="mb-1 text-sm font-semibold">{label}</p><div className="flex flex-wrap gap-2" role="group" aria-label={label}><Chip on={!value} onClick={() => onChange()}>All</Chip>{groupsIn(view).map((g) => <Chip key={g.id} on={value === g.id} onClick={() => onChange(value === g.id ? undefined : g.id)}>{g.name} {groupAbs(list, view, () => 0).find((x) => x.id === g.id)?.list.length ?? 0}</Chip>)}</div></div>
)

const Jump = ({ to, children }: { to: RefObject<HTMLElement | null>; children: ReactNode }) => <Button size="sm" variant="secondary" onClick={() => to.current?.scrollIntoView({ behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' })}>{children}</Button>
