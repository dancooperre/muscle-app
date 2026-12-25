import { useMemo, useRef, useState } from 'react'
import { Link } from 'react-router-dom'
import { getExercise, repUnit, type Exercise } from '../data/exercises'
import { partOf } from '../data/parts'
import { blockSeconds, changeSets, fmtMinutes, layoutTimes, type Layout } from '../lib/blocks'
import { canComplex, cellTarget, gridRows, isComplex, moveCell, moveRow, removeRow } from '../lib/grid'
import { noLoadLabel, type Loadout } from '../lib/loading'
import { FINDER_TABS, PICK_LABEL, caution, findExercises, insteadOf, rankLabel, ranked, tabOf, type Recommendation } from '../lib/picker'
import type { GenProfile } from '../lib/program'
import { needsGear } from '../lib/missing'
import { canRotate, hasRotations } from '../lib/rotation'
import type { ExerciseLog, PickId, SessionLog } from '../lib/session'
import { fmtWeight } from '../lib/units'
import { Badge, Button, Card, Chip, Why, cx, inputCls } from './ui'
import Icon from './Icon'
import Thumb from './Thumb'
import RotationGrid from './RotationGrid'

const cap = (s: string) => s[0].toUpperCase() + s.slice(1)
const partText = (e: Exercise) => cap(partOf(e) ?? 'your own exercise')

/** The three recommended workouts. One tap uses one. */
export function WorkoutPicks({ list, pick, saved, onPick, onUndo }: { list: Recommendation[]; pick: PickId; /** it is one of their saved workouts, shown in its own card */ saved?: boolean; onPick: (id: PickId) => void; onUndo?: () => void }) {
  const mine = pick === 'own' && !saved
  const now = pick === 'own' ? undefined : list.find((r) => r.id === pick) ?? list[0]
  const circle = (on: boolean) => <span aria-hidden className={cx('flex size-6 shrink-0 items-center justify-center rounded-full border-2', on ? 'border-accent bg-accent text-accent-ink' : 'border-muted')}>{on && <Icon name="check" size={14} strokeWidth={3} />}</span>
  const box = (on: boolean) => cx('flex min-h-14 w-full items-center gap-3 rounded-2xl border p-3 text-left transition active:scale-[.99]', on ? 'border-accent bg-accent/15' : 'border-line bg-surface2')
  const make = () => { onPick('own'); setTimeout(() => document.getElementById('checklist')?.scrollIntoView({ block: 'start' }), 50) }
  return (
    <Card help="picks">
      <h2 className="text-lg font-bold">Pick your workout</h2>
      <div className="mt-3 space-y-2" role="group" aria-label="Recommended workouts">
        {list.map((r) => {
          const on = r.id === now?.id
          return (
            <button key={r.id} aria-pressed={on} onClick={() => !on && onPick(r.id)} className={box(on)}>
              {circle(on)}
              <span className="min-w-0 flex-1">
                <span className="flex flex-wrap items-center gap-x-2 gap-y-1"><span className="min-w-0 break-words font-bold">{r.title}</span><span className={cx('rounded-full px-2 py-0.5 text-xs font-semibold', r.id === 'first' ? 'bg-accent text-accent-ink' : 'bg-surface text-muted')}>{PICK_LABEL[r.id]}</span></span>
                <span className="mt-0.5 block text-sm text-muted">{r.planned.length} exercises: {r.planned.slice(0, 3).map((x) => getExercise(x.exId).name).join(', ')}{r.planned.length > 3 ? ' and more' : ''}</span>
              </span>
            </button>
          )
        })}
        <button aria-pressed={mine} onClick={() => !mine && make()} className={box(mine)}>
          {circle(mine)}
          <span className="min-w-0 flex-1"><span className="block text-sm text-muted">{PICK_LABEL.own}</span><span className="block font-bold">Create your own workout</span><span className="mt-0.5 block text-sm text-muted">Each row is one rotation. Give it a name to use it again.</span></span>
        </button>
      </div>
      {onUndo && <Button variant="ghost" size="sm" icon="undo" className="mt-1" onClick={onUndo}>Undo</Button>}
      {now ? <Why>{now.why} Change anything below. It is only a suggestion.</Why>
        : <p className="mt-3 text-sm text-muted">This one is for today. Want it every week? <Link to="/mine" className="font-semibold text-accent underline">Build your own plan</Link></p>}
    </Card>
  )
}

interface ListProps {
  session: SessionLog
  layout: Layout
  units: 'metric' | 'imperial'
  gp: GenProfile
  loadout: Loadout
  /** the person's own plan: it keeps its order unless they ask for rotations */
  own: boolean
  /** `row` is the rotation they go in, 'new' starts one. Without it the app finds the best place. */
  onTick: (exIds: string[], row?: string, complex?: boolean) => void
  onComplex: (rowId: string, on: boolean) => void
  onEdit: (f: (x: SessionLog, l: Layout) => { session: SessionLog; layout: Layout }) => void
  onUntick: (i: number) => void
  onTrade: (i: number, exId: string) => void
  onRotate: (on: boolean) => void
  onLack: (i: number) => void
}
const tick = (on: boolean) => (
  <span aria-hidden className={cx('flex size-7 shrink-0 items-center justify-center rounded-lg border-2', on ? 'border-accent bg-accent text-accent-ink' : 'border-muted')}>{on && <Icon name="check" size={18} strokeWidth={3} />}</span>
)

/** Today's exercises to tick, grouped by rotation, with the search bar on top. */
export function WorkoutChecklist({ session, layout, units, gp, loadout, own, onTick, onComplex, onEdit, onUntick, onTrade, onRotate, onLack }: ListProps) {
  const [open, setOpen] = useState<string | undefined>()
  const [replacing, setReplacing] = useState<string | undefined>()
  const [said, setSaid] = useState('')
  const box = useRef<HTMLInputElement>(null)
  const used = session.exercises.map((e) => e.exId)
  const t = layoutTimes(layout, session)
  const blocks = layout.blocks.filter((b) => b.part === 'workout')
  const rotating = hasRotations(layout)
  const mine = session.pick === 'own'
  const swapAt = replacing ? used.indexOf(replacing) : -1
  const say = (x: string) => setSaid(x)

  const choose = (id: string) => {
    if (swapAt >= 0) { onTrade(swapAt, id); say(`${getExercise(id).name} replaces ${getExercise(replacing!).name}`); setReplacing(undefined); setOpen(undefined); return }
    const at = used.indexOf(id)
    if (at < 0) { onTick([id]); say(`${getExercise(id).name} added`) } else if (used.length > 1) { onUntick(at); say(`${getExercise(id).name} left out today`) }
  }
  /** The best replacements, and everything else about one exercise. */
  const instead = (e: ExerciseLog, i: number) => {
    const ex = getExercise(e.exId), choices = insteadOf(e.exId, gp, loadout, used, e.alts).slice(0, 3)
    return (
      <>
        <p className="text-sm font-semibold">Do this instead</p>
        {choices.length === 0 && <p className="mt-1 text-sm text-muted">Nothing else for this muscle fits your equipment. Search for any exercise.</p>}
        <ul className="mt-1 divide-y divide-line">
          {choices.map((c, k) => <li key={c.id}><button onClick={() => { onTrade(i, c.id); say(`${c.name} replaces ${ex.name}`); setOpen(undefined) }} className="flex min-h-14 w-full items-center gap-3 py-1 text-left">
            <Thumb ex={c} /><span className="min-w-0 flex-1"><span className="flex flex-wrap items-center gap-x-2"><span className="font-semibold">{c.name}</span><Badge tone={k ? 'neutral' : 'accent'}>{rankLabel(k)}</Badge></span><span className="block text-sm text-muted">{partText(c)}</span></span><Icon name="swap" size={18} className="text-accent" />
          </button></li>)}
        </ul>
        <div className="mt-1 flex flex-wrap gap-x-2">
          {needsGear(e.exId) && <Button size="sm" variant="secondary" onClick={() => onLack(i)}>I don't have it</Button>}
          <Button size="sm" variant="ghost" onClick={() => { setReplacing(e.exId); setTimeout(() => { box.current?.focus(); box.current?.scrollIntoView({ block: 'center' }) }) }}>Search for another</Button>
          {!ex.custom && <Link to={`/exercises/${e.exId}`} className="inline-flex min-h-11 items-center px-4 text-sm font-semibold text-accent">How to do it</Link>}
        </div>
      </>
    )
  }
  const row = (e: ExerciseLog, i: number) => {
    const ex = getExercise(e.exId), only = used.length < 2, isOpen = open === e.exId
    const amount = `${e.plan.length} × ${e.target.reps}${repUnit(e.exId) === 'sec' ? ' sec' : ''}`
    return (
      <li key={e.exId} className="py-1">
        <div className="flex flex-wrap items-center justify-end gap-x-1">
          <button role="checkbox" aria-checked disabled={only} aria-label={`${ex.name}, ${partText(ex)}, ${amount}`} onClick={() => { onUntick(i); say(`${ex.name} left out today`) }} className="flex min-h-14 min-w-[min(100%,11rem)] flex-1 items-center gap-3 rounded-xl text-left">
            {tick(true)}
            <span className="min-w-0 flex-1">
              <span className="block font-semibold">{ex.name}</span>
              <span className="block text-sm text-muted">{partText(ex)} · {amount} · <span className="whitespace-nowrap">{noLoadLabel(ex.equipment, e.target.kg) ?? fmtWeight(e.target.kg, units)}</span></span>
            </span>
          </button>
          <button onClick={() => { setOpen(isOpen ? undefined : e.exId); setReplacing(undefined) }} aria-expanded={isOpen} aria-label={`Change ${ex.name}`} className="flex min-h-11 min-w-11 shrink-0 items-center justify-center gap-1 rounded-xl px-2 text-sm font-semibold text-accent"><Icon name="swap" size={18} /><span className="hidden min-[360px]:inline">Change</span></button>
        </div>
        {isOpen && (
          <div className="rise mb-2 rounded-2xl bg-surface2 p-3">
            {instead(e, i)}
          </div>
        )}
      </li>
    )
  }
  const grid = mine || rotating
  const rows = gridRows(layout).map((b) => {
    const lifts = b.items.flatMap((it) => (it.type === 'lift' && session.exercises[it.ex] ? [session.exercises[it.ex]] : []))
    const muscles = [...new Set(lifts.flatMap((e) => getExercise(e.exId).primary.slice(0, 1)))].join(', ')
    return {
      id: b.id, complex: isComplex(b, session), rounds: b.rounds ?? lifts[0]?.plan.length ?? 0, note: `${cap(muscles || 'exercises')} · about ${fmtMinutes(blockSeconds(b, session))}`,
      cells: lifts.map((e) => {
        const ex = getExercise(e.exId), load = noLoadLabel(ex.equipment, e.target.kg)
        return { key: e.exId, ex, line: `${e.target.reps}${repUnit(e.exId) === 'sec' ? ' sec' : ' reps'}${load ? '' : ` · ${fmtWeight(e.target.kg, units)}`}` }
      }),
    }
  })
  const idx = (key: string) => used.indexOf(key)

  return (
    <Card help="checklist">
      <p className="sr-only" role="status" aria-live="polite">{said}</p>
      <div className="flex flex-wrap items-baseline justify-between gap-x-3">
        <h2 className="text-lg font-bold">Today's exercises</h2>
        <p className="text-sm text-muted">{used.length ? `${used.length} ${used.length === 1 ? 'exercise' : 'exercises'} · about ${fmtMinutes(t.partSec.workout)}` : 'Tap a + to add exercises.'}</p>
      </div>
      {(!mine || swapAt >= 0) && <div className="mt-3"><ExerciseFinder ref={box} gp={gp} loadout={loadout} used={used} first={used[0] ? tabOf(used[0]) : undefined} replacing={swapAt >= 0 ? getExercise(replacing!).name : undefined} onCancel={() => setReplacing(undefined)} onChoose={choose} canRemove={used.length > 1} /></div>}

      {grid && <div className="mt-3">
        <p className="mb-2 text-sm text-muted">Go across: one set of each. Then do the row again until every round is done, and go down to the next row.</p>
        <RotationGrid rows={rows} gp={gp} loadout={loadout} used={used} keepOne={!mine}
          onComplex={onComplex} canComplex={(id) => { const b = layout.blocks.find((x) => x.id === id); return !!b && canComplex(b, session) }}
          onAdd={(id, ids, complex) => { onTick(ids, id ?? 'new', complex); say(`${ids.map((x) => getExercise(x).name).join(', ')} added`) }}
          onRounds={(id, d) => onEdit((x, l) => changeSets(x, l, id, d))}
          onMoveRow={(id, d) => { onEdit((x, l) => moveRow(x, l, id, d)); say(d < 0 ? 'Rotation moved up' : 'Rotation moved down') }}
          onRemoveRow={(id) => { onEdit((x, l) => removeRow(x, l, id, mine)); say('Rotation deleted') }}
          canMoveCell={(k, d) => !!cellTarget(layout, idx(k), d)} onMoveCell={(k, d) => { onEdit((x, l) => moveCell(x, l, idx(k), d)); say(`${getExercise(k).name} moved`) }}
          panel={(k, close) => {
            const i = idx(k), e = session.exercises[i]
            return e && <>
              <Button size="sm" variant="danger" className="mb-2" disabled={!mine && used.length < 2} onClick={() => { close(); onUntick(i); say(`${getExercise(k).name} left out today`) }}>Take it out</Button>
              {instead(e, i)}
            </>
          }} />
      </div>}
      <div className="mt-3 space-y-3">
        {blocks.filter((b) => !grid || b.kind === 'timed').map((b) => {
          const rows = b.items.flatMap((it) => (it.type === 'lift' && session.exercises[it.ex] ? [row(session.exercises[it.ex], it.ex)] : it.type === 'move' ? [<li key={it.id} className="flex min-h-11 items-center justify-between gap-3 text-sm"><span className="font-semibold">{it.name}</span><span className="text-muted">{fmtMinutes(it.seconds)}</span></li>] : []))
          return <ul key={b.id} className="rounded-2xl border border-line px-3">{rows}</ul>
        })}
      </div>

      {!!session.off?.length && (
        <div className="mt-3">
          <h3 className="text-sm font-semibold text-muted">Not today</h3>
          <ul>{session.off.map((e) => (
            <li key={e.exId}><button role="checkbox" aria-checked={false} aria-label={`${getExercise(e.exId).name}, add it back`} onClick={() => { onTick([e.exId]); say(`${getExercise(e.exId).name} added`) }} className="flex min-h-12 w-full items-center gap-3 px-3 text-left text-muted">{tick(false)}<span className="min-w-0 flex-1">{getExercise(e.exId).name}</span></button></li>
          ))}</ul>
        </div>
      )}

      {(rotating || canRotate(session, layout)) && (
        <div className="mt-3 rounded-2xl bg-surface2 p-3">
          <p className="text-sm font-semibold">How do you want to do them?</p>
          <div className="mt-2 grid grid-cols-[repeat(auto-fit,minmax(min(100%,8rem),1fr))] gap-2" role="group" aria-label="Rotate or one at a time">
            <Chip on={rotating} onClick={() => !rotating && onRotate(true)}>Rotate</Chip>
            <Chip on={!rotating} onClick={() => rotating && onRotate(false)}>One at a time</Chip>
          </div>
          <p className="mt-2 text-sm text-muted">{rotating ? 'Do one set of each exercise in a rotation, then start again at the top until every round is done.' : 'Do all sets of one exercise, with a rest after each set.'}</p>
          <Why>{own ? 'Your own plan keeps its order until you choose Rotate. That changes today only. ' : ''}Each rotation mixes different muscles. Your chest gets a break while your triceps or biceps work, so you wait less. Every round ends with a 90-second rest.</Why>
        </div>
      )}
    </Card>
  )
}

interface FinderProps {
  gp: GenProfile
  loadout: Loadout
  used: string[]
  /** the muscle that is open when they browse */
  first?: string
  /** show the muscles right away */
  open?: boolean
  replacing?: string
  onCancel?: () => void
  onChoose: (exId: string) => void
  /** once a workout is running, exercises can be added but not taken out */
  canRemove: boolean
  /** already in the workout: these stay ticked here */
  locked?: string[]
  ref?: React.Ref<HTMLInputElement>
}
/** The search bar, and every exercise by muscle with the best three marked. */
export function ExerciseFinder({ gp, loadout, used, first, open, replacing, onCancel, onChoose, canRemove, locked, ref }: FinderProps) {
  const [q, setQ] = useState('')
  const [tab, setTab] = useState<string | undefined>(open ? first ?? 'chest' : undefined)
  const found = useMemo(() => findExercises(q, gp, loadout), [q, gp, loadout])
  const browse = useMemo(() => (tab ? ranked(tab, gp, loadout) : []), [tab, gp, loadout])
  const searching = q.trim() !== ''
  const list = searching ? found : browse
  const pick = (id: string) => { onChoose(id); if (replacing) { setQ(''); setTab(undefined) } } // the list stays, so they can tick more
  return (
    <div data-help="find">
      {replacing && <div className="mb-2 flex flex-wrap items-center justify-between gap-2 rounded-xl bg-accent/15 px-3 text-sm"><p className="font-semibold">Pick what replaces {replacing}</p><Button size="sm" variant="ghost" onClick={onCancel}>Cancel</Button></div>}
      <input ref={ref} type="search" className={inputCls} value={q} onChange={(e) => { setQ(e.target.value) }} placeholder="Search, for example bench or biceps" aria-label="Search for an exercise to add" enterKeyHint="search" autoComplete="off" />
      {!searching && (
        tab === undefined
          ? <Button size="sm" variant="ghost" icon="list" onClick={() => { setTab(first ?? 'chest') }}>See all exercises by muscle</Button>
          : <div className="mt-2 flex flex-wrap gap-1.5" role="group" aria-label="Muscle or kettlebell">
              {FINDER_TABS.map((m) => <Chip key={m.id} on={tab === m.id} onClick={() => setTab(m.id)} className="px-3!">{m.label}</Chip>)}
              <Button size="sm" variant="ghost" onClick={() => setTab(undefined)}>Close</Button>
            </div>
      )}
      {searching && found.length === 0 && <p role="status" className="mt-2 text-sm text-muted">Nothing found. Try a muscle, such as chest, or a shorter word.</p>}
      {list.length > 0 && (
        <ul className="mt-2 divide-y divide-line rounded-2xl border border-line bg-surface px-3" aria-label={searching ? 'Search results' : 'Exercises for this muscle'}>
          {list.map((e, i) => {
            const on = used.includes(e.id), warn = caution(e, gp, loadout), label = !searching && !warn ? rankLabel(i) : undefined
            return (
              <li key={e.id}>
                <button role="checkbox" aria-checked={on} disabled={on && (!canRemove || !!replacing || !!locked?.includes(e.id))} aria-label={`${e.name}${label ? `, ${label}` : ''}${warn ? `, ${warn}` : ''}`} onClick={() => pick(e.id)} className="flex min-h-16 w-full items-center gap-3 py-1.5 text-left">
                  {tick(on)}<Thumb ex={e} />
                  <span className="min-w-0 flex-1">
                    <span className="flex flex-wrap items-center gap-x-2"><span className="font-semibold">{e.name}</span>{label && <Badge tone={i ? 'neutral' : 'accent'}>{label}</Badge>}</span>
                    <span className="block text-sm text-muted">{partText(e)}{warn ? ` · ${warn}` : ''}</span>
                  </span>
                </button>
              </li>
            )
          })}
        </ul>
      )}
    </div>
  )
}
