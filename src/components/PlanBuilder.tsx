import { useMemo, useState } from 'react'
import { EXERCISES, NICKNAMES, getExercise, needsOf, repUnit } from '../data/exercises'
import { Button, Card, Why, cx, inputCls } from './ui'
import Icon from './Icon'
import { fmtWeight, readWeight, showWeight, weightUnit } from '../lib/units'
import {
  addExercise, addPart, addTimed, addToCircuit, exerciseCount, hasPart, makeCircuit, moveBlock, moveBlockTo, moveWithin,
  patchLift, patchMove, removeItem, setRounds, splitCircuit, splitOut, MAX_SETS, MAX_ROUNDS,
  type DBlock, type DDay, type DItem, type DLift,
} from '../lib/plandraft'
import { MAX_CIRCUIT } from '../lib/blocks'
import { cardioGear, gearOf, hasGear, type GearProfile } from '../lib/equipment'
import type { Units } from '../lib/types'

const PART_LABEL = { warmup: 'Warm-up', workout: 'Workout', cooldown: 'Cool-down' } as const
const EQ_LABEL: Record<string, string> = { barbell: 'Barbell', dumbbells: 'Dumbbells', machines: 'Machine', cables: 'Cable', bands: 'Bands', kettlebells: 'Kettlebell', pullup: 'Pull-up bar', bodyweight: 'Bodyweight' }

/** Small number stepper with 44 px buttons. */
function Stepper({ label, value, min, max, onChange, suffix = '' }: { label: string; value: number; min: number; max: number; onChange: (n: number) => void; suffix?: string }) {
  return (
    <div className="flex items-center gap-1" role="group" aria-label={label}>
      <button aria-label={`Fewer ${label}`} disabled={value <= min} onClick={() => onChange(value - 1)} className="flex size-11 items-center justify-center rounded-xl border border-line bg-surface2 disabled:opacity-30"><Icon name="minus" size={16} /></button>
      <span className="min-w-[3.25rem] text-center text-sm font-semibold" aria-live="polite">{value}{suffix} <span className="block text-[0.7rem] font-normal text-muted">{label}</span></span>
      <button aria-label={`More ${label}`} disabled={value >= max} onClick={() => onChange(value + 1)} className="flex size-11 items-center justify-center rounded-xl border border-line bg-surface2 disabled:opacity-30"><Icon name="plus" size={16} /></button>
    </div>
  )
}

function WeightField({ lift, units, onChange }: { lift: DLift; units: Units; onChange: (kg: number | undefined) => void }) {
  const w = lift.weight
  const shown = w.kind === 'fixed' ? String(showWeight(w.kg, units)) : ''
  const [text, setText] = useState(shown)
  const note = w.kind === 'ask' ? `Asked at the first set (your normal ${w.reps}-rep weight)` : w.kind === 'relative' ? `${w.lo}${w.hi !== w.lo ? `–${w.hi}` : ''}% ${w.dir} than day ${w.refDay + 1}` : undefined
  return (
    <label className="block text-sm">
      <span className="text-muted">Weight ({weightUnit(units)}) <span className="text-xs">leave empty for a suggestion</span></span>
      <input inputMode="decimal" className={cx(inputCls, 'mt-1')} value={note ? '' : text} placeholder={note ?? 'Suggested for you'} disabled={!!note}
        onChange={(e) => { setText(e.target.value); const n = parseFloat(e.target.value); onChange(Number.isFinite(n) && n > 0 && n < 1000 ? readWeight(n, units) : undefined) }} />
      {note && <span className="mt-1 block text-xs text-muted">{note}. Change it by deleting this exercise and adding it again.</span>}
    </label>
  )
}

interface Props {
  day: DDay
  units: Units
  profile: GearProfile
  onChange: (d: DDay) => void
}

/** Edit one day. Every drag has a button: move up, move down, add to circuit, take out of circuit. */
export default function PlanBuilder({ day, units, profile, onChange }: Props) {
  const owned = useMemo(() => new Set(gearOf(profile)), [profile])
  const [q, setQ] = useState('')
  const [drag, setDrag] = useState<{ item: string; block: string } | undefined>()
  const [over, setOver] = useState<string | undefined>()
  const [timedName, setTimedName] = useState('')
  const [timedMin, setTimedMin] = useState(10)
  const [announce, setAnnounce] = useState('')
  const say = (t: string) => setAnnounce(t)

  const results = useMemo(() => {
    const t = q.trim().toLowerCase()
    if (!t) return []
    return EXERCISES.filter((e) => !e.custom && (e.name.toLowerCase().includes(t) || e.primary.some((m) => m.toLowerCase().includes(t)) || (NICKNAMES[e.id] ?? []).some((n) => n.toLowerCase().includes(t)))).slice(0, 12)
  }, [q])

  const nameOf = (it: DItem) => (it.type === 'lift' ? getExercise(it.exId).name : it.name)
  const firstLift = day.blocks.filter((b) => b.part === 'workout').flatMap((b) => b.items).find((i) => i.type === 'lift')
  const lastLiftId = [...day.blocks.filter((b) => b.part === 'workout')].flatMap((b) => b.items).filter((i) => i.type === 'lift').at(-1)?.id

  const apply = (next: DDay, msg?: string) => { if (next !== day) { onChange(next); if (msg) say(msg) } }

  return (
    <div className="space-y-3">
      <p className="sr-only" role="status" aria-live="polite">{announce}</p>

      {day.blocks.length === 0 && <Card tone="flat"><p className="text-sm text-muted">Nothing here yet. Search the library below and tap Add.</p></Card>}

      <ol className="space-y-2">
        {day.blocks.map((b, bi) => {
          const prev = day.blocks[bi - 1]
          const showPart = !prev || prev.part !== b.part
          const first = bi === 0 || prev.part !== b.part
          const last = bi === day.blocks.length - 1 || day.blocks[bi + 1].part !== b.part
          const circuit = b.kind === 'circuit'
          const dropping = over === b.id && !!drag && drag.block !== b.id
          return (
            <li key={b.id}>
              {showPart && <h3 className="mb-1 mt-3 text-xs font-semibold uppercase tracking-widest text-accent">{PART_LABEL[b.part]}</h3>}
              {drag && b.part === 'workout' && drag.block !== b.id && (
                <div onDragOver={(e) => { e.preventDefault(); setOver(`before-${b.id}`) }} onDragLeave={() => setOver(undefined)}
                  onDrop={(e) => { e.preventDefault(); apply(moveBlockTo(day, drag.block, b.id), 'Moved'); setDrag(undefined); setOver(undefined) }}
                  className={cx('mb-1 flex h-6 items-center justify-center rounded-lg border border-dashed text-[0.7rem] text-muted', over === `before-${b.id}` ? 'border-accent text-accent' : 'border-line')}>Drop here to move above</div>
              )}
              <Card className={cx('!p-3', dropping && 'border-accent')}>
                <div
                  onDragOver={(e) => { if (drag && b.part === 'workout' && drag.block !== b.id) { e.preventDefault(); setOver(b.id) } }}
                  onDragLeave={() => setOver(undefined)}
                  onDrop={(e) => { e.preventDefault(); if (drag) apply(makeCircuit(day, drag.item, b.items[b.items.length - 1].id), 'Made a rotation'); setDrag(undefined); setOver(undefined) }}>
                  <div className="flex items-start gap-2">
                    {b.part === 'workout' && b.items[0].type === 'lift' && !circuit && (
                      <span draggable onDragStart={(e) => { e.dataTransfer.setData('text/plain', b.items[0].id); e.dataTransfer.effectAllowed = 'move'; setDrag({ item: b.items[0].id, block: b.id }) }} onDragEnd={() => { setDrag(undefined); setOver(undefined) }}
                        className="mt-1 hidden cursor-grab select-none rounded-lg bg-surface2 px-2 py-2 text-muted [@media(hover:hover)]:block" aria-hidden title="Drag to reorder, or drop onto another exercise to make a rotation">⠿</span>
                    )}
                    <div className="min-w-0 flex-1">
                      {circuit && <p className="mb-1 text-sm font-bold text-accent">Rotation · {b.items.length} exercises</p>}
                      {b.items.map((it, k) => (
                        <ItemEditor key={it.id} it={it} name={nameOf(it)} block={b} index={k} day={day} units={units} apply={apply}
                          canJoinUp={b.part === 'workout' && it.type === 'lift' && !circuit && b.items.length === 1 && firstLift?.id !== it.id}
                          canJoinNext={b.part === 'workout' && it.type === 'lift' && !circuit && b.items.length === 1 && firstLift?.id === it.id && lastLiftId !== it.id}
                          circuitFull={circuit && b.items.length >= MAX_CIRCUIT} />
                      ))}
                      {circuit && (
                        <div className="mt-2 flex flex-wrap items-center gap-2 border-t border-line pt-2">
                          <Stepper label="rounds" value={b.rounds ?? 3} min={1} max={MAX_ROUNDS} onChange={(n) => apply(setRounds(day, b.id, n))} />
                          <Button variant="secondary" size="sm" onClick={() => apply(splitCircuit(day, b.id), 'Rotation split into single exercises')}>Split rotation</Button>
                        </div>
                      )}
                    </div>
                    <div className="flex shrink-0 flex-col gap-1">
                      <button aria-label={`Move ${circuit ? 'rotation' : nameOf(b.items[0])} up`} disabled={first} onClick={() => apply(moveBlock(day, b.id, -1), 'Moved up')} className="flex size-11 items-center justify-center rounded-xl border border-line bg-surface2 disabled:opacity-30"><Icon name="up" size={18} /></button>
                      <button aria-label={`Move ${circuit ? 'rotation' : nameOf(b.items[0])} down`} disabled={last} onClick={() => apply(moveBlock(day, b.id, 1), 'Moved down')} className="flex size-11 items-center justify-center rounded-xl border border-line bg-surface2 disabled:opacity-30"><Icon name="down" size={18} /></button>
                    </div>
                  </div>
                </div>
              </Card>
            </li>
          )
        })}
      </ol>

      <Card>
        <h3 className="font-bold">Add an exercise</h3>
        <label className="mt-2 block">
          <span className="sr-only">Search the exercise library</span>
          <input className={inputCls} value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search: bench, row, squat, chest…" enterKeyHint="search" />
        </label>
        {q.trim() && results.length === 0 && <p className="mt-2 text-sm text-muted">Nothing in the library matches. Add it as a timed move below, or import it with your plan.</p>}
        <ul className="mt-2 divide-y divide-line">
          {results.map((e) => (
            <li key={e.id} className="flex min-h-14 items-center gap-3 py-2">
              <span className="min-w-0 flex-1"><span className="block font-semibold">{e.name}</span><span className="block text-xs text-muted">{EQ_LABEL[e.equipment] ?? e.equipment} · {e.primary.join(', ')}{!hasGear(owned, needsOf(e)) ? ' · not in your equipment' : ''}</span></span>
              <Button size="sm" icon="plus" onClick={() => { apply(addExercise(day, e.id), `${e.name} added`); setQ('') }} aria-label={`Add ${e.name}`}>Add</Button>
            </li>
          ))}
        </ul>
        <Why>These start at 3 sets and the usual rep range (big lifts 6 to 10, other lifts 8 to 12). Leave the weight empty and we suggest one from what you own. Rate each exercise after you do it and the app adds reps, then weight.</Why>
      </Card>

      <Card>
        <h3 className="font-bold">Add a timed move</h3>
        <p className="text-sm text-muted">Cardio, a stretch or anything you just time.</p>
        <div className="mt-2 grid grid-cols-[1fr_auto] gap-2">
          <input aria-label="Name of the timed move" className={inputCls} value={timedName} onChange={(e) => setTimedName(e.target.value.slice(0, 60))} placeholder="Treadmill walk" />
          <Stepper label="min" value={timedMin} min={1} max={120} onChange={setTimedMin} />
        </div>
        <div className="mt-2 flex flex-wrap gap-2">
          {(['warmup', 'workout', 'cooldown'] as const).map((p) => (
            <Button key={p} variant="secondary" size="sm" disabled={!timedName.trim()} onClick={() => { apply(addTimed(day, p, timedName, timedMin * 60), `${timedName} added to ${PART_LABEL[p]}`); setTimedName('') }}>Add to {PART_LABEL[p].toLowerCase()}</Button>
          ))}
        </div>
      </Card>

      {exerciseCount(day) > 0 && (!hasPart(day, 'warmup') || !hasPart(day, 'cooldown')) && (
        <Card>
          <h3 className="font-bold">Warm-up and cool-down</h3>
          <p className="text-sm text-muted">This day has {!hasPart(day, 'warmup') && !hasPart(day, 'cooldown') ? 'neither' : !hasPart(day, 'warmup') ? 'no warm-up' : 'no cool-down'}. Add the same easy ones the app makes for its own plans. You can shorten or skip them in gym mode.</p>
          <div className="mt-2 flex flex-wrap gap-2">
            {!hasPart(day, 'warmup') && <Button variant="secondary" size="sm" onClick={() => apply(addPart(day, 'warmup', cardioGear(profile)), 'Warm-up added')}>Add a warm-up</Button>}
            {!hasPart(day, 'cooldown') && <Button variant="secondary" size="sm" onClick={() => apply(addPart(day, 'cooldown', cardioGear(profile)), 'Cool-down added')}>Add a cool-down</Button>}
          </div>
        </Card>
      )}
    </div>
  )
}

function ItemEditor({ it, name, block, index, day, units, apply, canJoinUp, canJoinNext, circuitFull }: {
  it: DItem; name: string; block: DBlock; index: number; day: DDay; units: Units; apply: (d: DDay, msg?: string) => void
  canJoinUp: boolean; canJoinNext: boolean; circuitFull: boolean
}) {
  const [open, setOpen] = useState(false)
  const circuit = block.kind === 'circuit'
  const lift = it.type === 'lift' ? it : undefined
  const line = lift
    ? `${circuit ? '' : `${lift.sets} sets × `}${lift.repsMin === lift.repsMax ? lift.repsMin : `${lift.repsMin}–${lift.repsMax}`} ${repUnit(lift.exId) === 'sec' ? 'sec' : 'reps'}${lift.weight.kind === 'fixed' ? ` · ${fmtWeight(lift.weight.kg, units)}` : ''}`
    : `${Math.round((it as Extract<DItem, { type: 'move' }>).seconds / 60 * 10) / 10} min`
  return (
    <div className={cx(circuit && index > 0 && 'mt-2 border-t border-line pt-2')}>
      <button onClick={() => setOpen(!open)} aria-expanded={open} aria-label={`${name}, ${open ? 'close' : 'edit'}`} className="flex min-h-11 w-full items-center gap-2 text-left">
        <span className="min-w-0 flex-1"><span className="block truncate font-bold">{name}</span><span className="block text-xs text-muted">{line}{it.type === 'lift' && it.alts?.length ? ` · or ${it.alts.map((a) => getExercise(a).name).join(', ')}` : ''}</span></span>
        <Icon name={open ? 'up' : 'down'} size={16} className="text-muted" />
      </button>
      {open && (
        <div className="mt-2 space-y-3">
          {lift && (
            <>
              <div className="flex flex-wrap gap-3">
                {!circuit && <Stepper label="sets" value={lift.sets} min={1} max={MAX_SETS} onChange={(n) => apply(patchLift(day, it.id, { sets: n }))} />}
                <Stepper label="min reps" value={lift.repsMin} min={1} max={100} onChange={(n) => apply(patchLift(day, it.id, { repsMin: n, repsMax: Math.max(n, lift.repsMax) }))} />
                <Stepper label="max reps" value={lift.repsMax} min={1} max={100} onChange={(n) => apply(patchLift(day, it.id, { repsMax: n, repsMin: Math.min(n, lift.repsMin) }))} />
              </div>
              <WeightField lift={lift} units={units} onChange={(kg) => apply(patchLift(day, it.id, { weight: kg === undefined ? { kind: 'none' } : { kind: 'fixed', kg } }))} />
            </>
          )}
          {it.type === 'move' && <Stepper label="min" value={Math.max(1, Math.round(it.seconds / 60))} min={1} max={120} onChange={(n) => apply(patchMove(day, it.id, { seconds: n * 60 }))} />}
          <label className="block text-sm"><span className="text-muted">Your note (stays on this phone)</span>
            <input className={cx(inputCls, 'mt-1')} value={it.note ?? ''} maxLength={200} onChange={(e) => apply(it.type === 'lift' ? patchLift(day, it.id, { note: e.target.value || undefined }) : patchMove(day, it.id, { note: e.target.value || undefined }))} /></label>
          <div className="flex flex-wrap gap-2">
            {circuit && <>
              <Button variant="secondary" size="sm" disabled={index === 0} onClick={() => apply(moveWithin(day, it.id, -1), 'Moved up in the rotation')} aria-label={`Move ${name} up in the rotation`}>Up in rotation</Button>
              <Button variant="secondary" size="sm" disabled={index === block.items.length - 1} onClick={() => apply(moveWithin(day, it.id, 1), 'Moved down in the rotation')} aria-label={`Move ${name} down in the rotation`}>Down in rotation</Button>
              <Button variant="secondary" size="sm" onClick={() => apply(splitOut(day, it.id), `${name} taken out of the rotation`)}>Take out of rotation</Button>
            </>}
            {canJoinUp && <Button variant="secondary" size="sm" disabled={circuitFull} onClick={() => apply(addToCircuit(day, it.id), `${name} added to the rotation above`)}>Add to rotation above</Button>}
            {canJoinNext && <Button variant="secondary" size="sm" onClick={() => apply(addToCircuit(day, it.id, true), `${name} joined with the next exercise`)}>Rotate with next</Button>}
            <Button variant="danger" size="sm" onClick={() => apply(removeItem(day, it.id), `${name} removed`)} aria-label={`Remove ${name}`}>Remove</Button>
          </div>
        </div>
      )}
    </div>
  )
}

