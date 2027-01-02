import { useState } from 'react'
import { getExercise, repUnit } from '../data/exercises'
import { Button, Card, Why, cx, inputCls } from './ui'
import Icon from './Icon'
import { fmtWeight, readWeight, showWeight, weightUnit } from '../lib/units'
import {
  addPart, addTimed, exerciseCount, hasPart, makeCircuit, moveBlock,
  patchLift, patchMove, removeItem, setRounds, splitCircuit, MAX_SETS,
  type DBlock, type DDay, type DItem, type DLift,
} from '../lib/plandraft'
import type { Part } from '../lib/blocks'
import { cardioGear } from '../lib/equipment'
import type { Profile, Units } from '../lib/types'
import { useGp } from '../lib/useGp'
import RotationGrid from './RotationGrid'
import { addToPlanRow, canPlanComplex, movePlanCell, movePlanRow, planCellTarget, planRows, removePlanRow, setPlanComplex } from '../lib/grid'

const PART_LABEL = { warmup: 'Warm-up', workout: 'Workout', cooldown: 'Cool-down' } as const

/** Small number stepper with 44 px buttons. */
export function Stepper({ label, value, min, max, step = 1, onChange, suffix = '' }: { label: string; value: number; min: number; max: number; step?: number; onChange: (n: number) => void; suffix?: string }) {
  return (
    <div className="flex items-center gap-1" role="group" aria-label={label}>
      <button aria-label={`Fewer ${label}`} disabled={value <= min} onClick={() => onChange(Math.max(min, value - step))} className="flex size-11 items-center justify-center rounded-xl border border-line bg-surface2 disabled:opacity-30"><Icon name="minus" size={16} /></button>
      <span className="min-w-[3.25rem] text-center text-sm font-semibold" aria-live="polite">{value}{suffix} <span className="block text-[0.7rem] font-normal text-muted">{label}</span></span>
      <button aria-label={`More ${label}`} disabled={value >= max} onClick={() => onChange(Math.min(max, value + step))} className="flex size-11 items-center justify-center rounded-xl border border-line bg-surface2 disabled:opacity-30"><Icon name="plus" size={16} /></button>
    </div>
  )
}

export function WeightField({ lift, units, onChange }: { lift: DLift; units: Units; onChange: (kg: number | undefined) => void }) {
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
  profile: Profile
  onChange: (d: DDay) => void
}

/** Edit one day. The workout is a grid: each row is one rotation. Every drag has a button. */
export default function PlanBuilder({ day, units, profile, onChange }: Props) {
  const [timedName, setTimedName] = useState('')
  const [timedMin, setTimedMin] = useState(10)
  const [announce, setAnnounce] = useState('')
  const say = (t: string) => setAnnounce(t)

  const { gp, loadout } = useGp(profile)
  const lifts = day.blocks.flatMap((b) => b.items).flatMap((i) => (i.type === 'lift' ? [i.exId] : []))

  const nameOf = (it: DItem) => (it.type === 'lift' ? getExercise(it.exId).name : it.name)
  const apply = (next: DDay, msg?: string) => { if (next !== day) { onChange(next); if (msg) say(msg) } }

  const rows = planRows(day)
  const rowOf = (b: DBlock) => {
    const mine = b.items.filter((it): it is DLift => it.type === 'lift'), rounds = b.rounds ?? mine[0]?.sets ?? 0
    return {
      id: b.id, rounds, complex: !!b.complex, note: [...new Set(mine.flatMap((it) => getExercise(it.exId).primary.slice(0, 1)))].join(', ').replace(/^./, (c) => c.toUpperCase()),
      cells: mine.map((it) => ({ key: it.id, ex: getExercise(it.exId), line: `${repsText(it)}${it.weight.kind === 'fixed' ? ` · ${fmtWeight(it.weight.kg, units)}` : ''}` })),
      extra: b.kind === 'circuit' ? <Button variant="secondary" size="sm" onClick={() => apply(splitCircuit(day, b.id), 'Rotation split into single exercises')}>One at a time</Button> : undefined,
    }
  }
  /** Warm-up, cool-down and timed moves: a list, because they are not part of a rotation. */
  const others = (part: Part) => {
    const list = day.blocks.filter((b) => b.part === part && !rows.includes(b))
    if (!list.length) return null
    const at = (b: DBlock) => day.blocks.indexOf(b), free = (b: DBlock, d: -1 | 1) => day.blocks[at(b) + d]?.part === part
    return (
      <section>
        <h3 className="mb-1 mt-3 text-xs font-semibold uppercase tracking-widest text-accent">{part === 'workout' ? 'Timed moves' : PART_LABEL[part]}</h3>
        <ol className="space-y-2">{list.map((b) => (
          <li key={b.id}><Card className="!p-3"><div className="flex items-start gap-2">
            <div className="min-w-0 flex-1">{b.items.map((it) => <ItemEditor key={it.id} it={it} name={nameOf(it)} block={b} day={day} units={units} apply={apply} />)}</div>
            <div className="flex shrink-0 flex-col gap-1">
              <button aria-label={`Move ${nameOf(b.items[0])} up`} disabled={!free(b, -1)} onClick={() => apply(moveBlock(day, b.id, -1), 'Moved up')} className="flex size-11 items-center justify-center rounded-xl border border-line bg-surface2 disabled:opacity-30"><Icon name="up" size={18} /></button>
              <button aria-label={`Move ${nameOf(b.items[0])} down`} disabled={!free(b, 1)} onClick={() => apply(moveBlock(day, b.id, 1), 'Moved down')} className="flex size-11 items-center justify-center rounded-xl border border-line bg-surface2 disabled:opacity-30"><Icon name="down" size={18} /></button>
            </div>
          </div></Card></li>
        ))}</ol>
      </section>
    )
  }

  return (
    <div className="space-y-3">
      <p className="sr-only" role="status" aria-live="polite">{announce}</p>

      {day.blocks.length === 0 && <Card tone="flat"><p className="text-sm text-muted">Nothing here yet. Tap a + and tick every exercise you want. Each row is one rotation.</p></Card>}

      {others('warmup')}
      <h3 className="mb-1 mt-3 text-xs font-semibold uppercase tracking-widest text-accent">Workout</h3>
      <RotationGrid rows={rows.map(rowOf)} gp={gp} loadout={loadout} used={lifts}
        canComplex={(id) => { const b = rows.find((x) => x.id === id); return !!b && canPlanComplex(b) }}
        onComplex={(id, on) => apply({ ...day, blocks: day.blocks.map((b) => (b.id === id ? setPlanComplex(b, on) : b)) }, on ? 'Kettlebell complex on' : 'Kettlebell complex off')}
        onAdd={(id, ids, complex) => apply(addToPlanRow(day, id, ids, complex), `${ids.map((x) => getExercise(x).name).join(', ')} added`)}
        onRounds={(id, d) => { const b = rows.find((x) => x.id === id)!, it = b.items[0]; apply(b.kind === 'circuit' ? setRounds(day, id, (b.rounds ?? 3) + d) : it.type === 'lift' ? patchLift(day, it.id, { sets: it.sets + d }) : day) }}
        onMoveRow={(id, d) => apply(movePlanRow(day, id, d), d < 0 ? 'Moved up' : 'Moved down')}
        onRemoveRow={(id) => apply(removePlanRow(day, id), 'Rotation deleted')}
        canMoveCell={(k, d) => !!planCellTarget(day, k, d)} onMoveCell={(k, d) => apply(movePlanCell(day, k, d), 'Moved')}
        onDrop={(k, id) => { const last = rows.find((b) => b.id === id)?.items.at(-1); if (last) apply(makeCircuit(day, k, last.id), 'Moved to the rotation') }}
        panel={(k) => { const b = rows.find((x) => x.items.some((it) => it.id === k)), it = b?.items.find((x) => x.id === k); return b && it && <ItemEditor key={k} it={it} name={nameOf(it)} block={b} day={day} units={units} apply={apply} always /> }} />
      {others('workout')}
      {others('cooldown')}
      <Why>New exercises start at 3 sets and the usual rep range (big lifts 6 to 10, other lifts 8 to 12). Leave the weight empty and we suggest one from what you own. Rate each exercise after you do it and the app adds reps, then weight.</Why>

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

const repsText = (l: DLift) => `${l.repsMin === l.repsMax ? l.repsMin : `${l.repsMin}–${l.repsMax}`} ${repUnit(l.exId) === 'sec' ? 'sec' : 'reps'}`

function ItemEditor({ it, name, block, day, units, apply, always }: {
  it: DItem; name: string; block: DBlock; day: DDay; units: Units; apply: (d: DDay, msg?: string) => void
  /** no header to open: it is shown under the grid already */
  always?: boolean
}) {
  const [open, setOpen] = useState(!!always)
  const circuit = block.kind === 'circuit'
  const lift = it.type === 'lift' ? it : undefined
  const line = lift
    ? `${circuit ? '' : `${lift.sets} sets × `}${repsText(lift)}${lift.weight.kind === 'fixed' ? ` · ${fmtWeight(lift.weight.kg, units)}` : ''}`
    : `${Math.round((it as Extract<DItem, { type: 'move' }>).seconds / 60 * 10) / 10} min`
  return (
    <div>
      {always ? it.type === 'lift' && !!it.alts?.length && <p className="mb-2 text-sm text-muted">Or {it.alts.map((a) => getExercise(a).name).join(', ')}</p> : <button onClick={() => setOpen(!open)} aria-expanded={open} aria-label={`${name}, ${open ? 'close' : 'edit'}`} className="flex min-h-11 w-full items-center gap-2 text-left">
        <span className="min-w-0 flex-1"><span className="block truncate font-bold">{name}</span><span className="block text-xs text-muted">{line}{it.type === 'lift' && it.alts?.length ? ` · or ${it.alts.map((a) => getExercise(a).name).join(', ')}` : ''}</span></span>
        <Icon name={open ? 'up' : 'down'} size={16} className="text-muted" />
      </button>}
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
            <Button variant="danger" size="sm" onClick={() => apply(removeItem(day, it.id), `${name} removed`)} aria-label={`Remove ${name}`}>Remove</Button>
          </div>
        </div>
      )}
    </div>
  )
}

