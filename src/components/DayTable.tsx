import { useState } from 'react'
import { getExercise } from '../data/exercises'
import {
  boxText, canLinkNext, changeSets, circuitHint, clockLabel, dropPart, fmtMinutes, layoutTimes, linkWithNext, moveBlock, nonCompeting, setExtra, sharedMuscles, unlink,
  type Block, type Extra, type Item, type Layout, type Part,
} from '../lib/blocks'
import { DETAIL_COLS, type DetailCol, type Prefs } from '../lib/prefs'
import { noLoadLabel } from '../lib/loading'
import type { SessionLog } from '../lib/session'
import type { Units } from '../lib/types'
import { fmtWeight } from '../lib/units'
import { Badge, Button, Card, Chip, cx, inputCls } from './ui'
import Icon from './Icon'

const PART_LABEL: Record<Part, string> = { warmup: 'Warm-up', workout: 'Workout', cooldown: 'Cool-down' }
const MAX_COLS = 4

interface Props {
  session: SessionLog
  layout: Layout
  prefs: Prefs
  units: Units
  /** true once the workout has started: the Done button on a row logs the next set */
  live: boolean
  locked: boolean
  onEdit: (f: (s: SessionLog, l: Layout) => { session: SessionLog; layout: Layout }) => void
  onPrefs: (p: Partial<Prefs>) => void
  onLogNext: (exIndex: number) => void
}

export default function DayTable({ session, layout, prefs, units, live, locked, onEdit, onPrefs, onLogNext }: Props) {
  const [open, setOpen] = useState<string | undefined>()
  const t = layoutTimes(layout, session)
  const edit = (f: (s: SessionLog, l: Layout) => { session: SessionLog; layout: Layout }) => !locked && onEdit(f)
  const toggleCol = (c: DetailCol) => onPrefs({ cols: prefs.cols.includes(c) ? prefs.cols.filter((x) => x !== c) : [...prefs.cols, c] })

  let lastPart: Part | undefined
  return (
    <div className="space-y-3">
      <Card tone="flat">
        <div className="flex flex-wrap items-end justify-between gap-3">
          <div>
            <p className="text-xs font-semibold uppercase tracking-widest text-muted">Day total</p>
            <p className="text-3xl font-extrabold tabular-nums" aria-live="polite">{fmtMinutes(t.totalSec)}</p>
            <p className="text-sm text-muted">{clockLabel(prefs.startTime, 0)} to {clockLabel(prefs.startTime, t.totalSec)}</p>
          </div>
          <label className="text-sm text-muted">Start at
            <input type="time" value={prefs.startTime} onChange={(e) => e.target.value && onPrefs({ startTime: e.target.value })} className={cx(inputCls, 'mt-1 w-32!')} aria-label="Workout start time" />
          </label>
        </div>
        <p className="mt-3 text-sm font-semibold">Show details</p>
        <div className="mt-1.5 flex flex-wrap gap-1.5" role="group" aria-label="Detail columns">
          {DETAIL_COLS.map((c) => <Chip key={c.id} on={prefs.cols.includes(c.id)} onClick={() => toggleCol(c.id)} className="px-3! text-xs!">{c.label}</Chip>)}
        </div>
        <p className="mt-2 text-xs text-muted">Hiding a column only hides it. Nothing you typed or logged is deleted. Tap a row to open it.</p>
      </Card>

      {layout.blocks.map((b, bi) => {
        const bt = t.blocks[bi]
        const showPart = b.part !== lastPart
        lastPart = b.part
        return (
          <div key={b.id}>
            {showPart && (
              <div className="mb-1.5 mt-3 flex items-center justify-between">
                <h3 className="text-sm font-bold uppercase tracking-widest text-accent">{PART_LABEL[b.part]} · {fmtMinutes(t.partSec[b.part])}</h3>
                {!live && !locked && b.part !== 'workout' && (
                  <button className="min-h-11 px-2 text-xs font-semibold text-muted underline" onClick={() => edit((s, l) => ({ session: s, layout: dropPart(l, b.part as 'warmup' | 'cooldown') }))}>Skip {PART_LABEL[b.part].toLowerCase()}</button>
                )}
              </div>
            )}
            <Card className="p-0! overflow-hidden">
              <div className="flex items-center justify-between gap-2 border-b border-line bg-surface2 px-3 py-2 text-xs">
                <span className="font-bold">{b.kind === 'circuit' ? `Circuit · ${b.rounds} ${b.rounds === 1 ? 'round' : 'rounds'}` : b.kind === 'timed' ? 'Timed' : 'Straight sets'}</span>
                <span className="tabular-nums text-muted">{clockLabel(prefs.startTime, bt.startSec)} · {fmtMinutes(bt.seconds)}</span>
              </div>
              <div className="divide-y divide-line">
                {b.items.map((it, k) => (
                  <Row key={`${b.id}-${k}`} b={b} it={it} k={k} session={session} prefs={prefs} units={units} live={live} locked={locked}
                    open={open === `${b.id}-${k}`} toggle={() => setOpen(open === `${b.id}-${k}` ? undefined : `${b.id}-${k}`)} edit={edit} onLogNext={onLogNext} />
                ))}
              </div>
              {b.part === 'workout' && b.kind === 'circuit' && <CircuitTools b={b} session={session} layout={layout} edit={edit} locked={locked} />}
            </Card>
          </div>
        )
      })}
    </div>
  )
}

function CircuitTools({ b, session, layout, edit, locked }: { b: Block; session: SessionLog; layout: Layout; edit: Props['onEdit']; locked: boolean }) {
  const canAdd = !locked && canLinkNext(session, layout, b.id)
  const shared = sharedMuscles(b, session)
  const free = b.items.length ? nonCompeting((b.items[0] as { ex: number }).ex, session) : []
  return (
    <div className="space-y-2 border-t border-line p-3">
      <div className="flex items-center justify-between gap-2">
        <span className="text-sm font-semibold">Rounds</span>
        <div className="flex items-center gap-2">
          <button aria-label="Remove a round" disabled={locked} className="flex size-11 items-center justify-center rounded-xl border border-line bg-surface2 disabled:opacity-30" onClick={() => edit((s, l) => changeSets(s, l, b.id, -1))}><Icon name="minus" size={18} /></button>
          <span className="w-6 text-center font-bold tabular-nums">{b.rounds}</span>
          <button aria-label="Add a round" disabled={locked} className="flex size-11 items-center justify-center rounded-xl border border-line bg-surface2 disabled:opacity-30" onClick={() => edit((s, l) => changeSets(s, l, b.id, 1))}><Icon name="plus" size={18} /></button>
        </div>
      </div>
      {shared.length > 0 && (
        <p className="rounded-xl bg-surface2 p-2 text-xs text-muted">{circuitHint} {free.length > 0 && <>Pairs that do not compete: {free.slice(0, 2).map((i) => getExercise(session.exercises[i].exId).name).join(', ')}.</>}</p>
      )}
      <div className="flex flex-wrap gap-2">
        <Button variant="secondary" size="sm" disabled={!canAdd} onClick={() => edit((s, l) => linkWithNext(s, l, b.id))}>Add next exercise</Button>
        <Button variant="secondary" size="sm" disabled={locked} onClick={() => edit((s, l) => ({ session: s, layout: unlink(l, b.id, s) }))}>Split into separate exercises</Button>
      </div>
      {!canAdd && !locked && <p className="text-xs text-muted">{b.items.length >= 6 ? 'A circuit holds up to 6 exercises.' : 'Add next exercise joins the straight-set exercise right below this circuit. Sets already logged cannot be re-shaped.'}</p>}
    </div>
  )
}

function Row({ b, it, k, session, prefs, units, live, locked, open, toggle, edit, onLogNext }: {
  b: Block; it: Item; k: number; session: SessionLog; prefs: Prefs; units: Units; live: boolean; locked: boolean; open: boolean
  toggle: () => void; edit: Props['onEdit']; onLogNext: (i: number) => void
}) {
  if (it.type === 'move') {
    return (
      <div className="flex min-h-12 items-center justify-between gap-3 px-3 py-2">
        <span className="min-w-0 truncate text-sm font-semibold">{it.name}</span>
        <span className="shrink-0 text-sm tabular-nums text-muted">{it.seconds >= 60 ? `${Math.round(it.seconds / 6) / 10} min` : `${it.seconds} s`}</span>
      </div>
    )
  }
  const log = session.exercises[it.ex]
  if (!log) return null
  const ex = getExercise(log.exId)
  if (it.type === 'light') {
    return <div className="flex min-h-12 items-center justify-between gap-3 px-3 py-2 text-sm"><span className="truncate font-semibold">{ex.name}, light set</span><span className="shrink-0 text-muted">{it.reps} reps · {Math.round(it.pct * 100)}%</span></div>
  }
  const n = log.plan.length
  const shown = log.plan.slice(0, MAX_COLS)
  const extra: Extra = it.extra ?? {}
  const done = log.sets.length >= n
  const cell = (i: number) => {
    const logged = log.sets[i]
    return (
      <span key={i} className={cx('flex min-h-9 min-w-11 flex-1 flex-col items-center justify-center rounded-lg border px-1 text-xs tabular-nums', logged ? 'border-accent bg-accent/15 font-bold text-accent' : 'border-line bg-surface2 text-muted')}>
        <span className="text-[10px] opacity-70">{b.kind === 'circuit' ? 'R' : 'S'}{i + 1}</span>
        {logged ? boxText(logged.reps, logged.kg, units) : log.plan[i].reps}
      </span>
    )
  }
  const setExt = (patch: Extra) => edit((s, l) => ({ session: s, layout: setExtra(l, b.id, k, patch) }))
  const noLoad = noLoadLabel(ex.equipment, log.plan[0].kg)
  const col = (c: DetailCol) => prefs.cols.includes(c)
  return (
    <div>
      <div className="flex items-center gap-2 px-3 py-2">
        <button onClick={toggle} aria-expanded={open} aria-label={`${ex.name}, ${open ? 'close' : 'open'} details`} className="flex min-h-12 min-w-0 flex-1 items-center gap-2 text-left">
          <span className="min-w-0 flex-1">
            <span className="block truncate text-sm font-semibold">{ex.name}</span>
            <span className="block truncate text-xs text-muted">{n} {b.kind === 'circuit' ? 'rounds' : 'sets'} · {noLoad ?? fmtWeight(log.plan[0].kg, units)}</span>
          </span>
          <Icon name={open ? 'up' : 'down'} size={16} className="shrink-0 text-muted" />
        </button>
        <div className="flex w-[9.5rem] shrink-0 gap-1" aria-hidden={false}>{shown.map((_, i) => cell(i))}{n > MAX_COLS && <span className="flex min-w-8 items-center justify-center text-xs text-muted">+{n - MAX_COLS}</span>}</div>
        {live && !locked && (
          <Button size="sm" variant={done ? 'ghost' : 'primary'} disabled={done} aria-label={`Done: ${ex.name}`} onClick={() => onLogNext(it.ex)}>Done</Button>
        )}
      </div>
      {open && (
        <div className="rise space-y-3 bg-surface2/50 px-3 pb-3 pt-2">
          <div className="flex flex-wrap gap-1.5">{log.plan.map((_, i) => cell(i))}</div>
          {b.kind !== 'circuit' && (
            <div className="flex items-center justify-between gap-2">
              <span className="text-sm font-semibold">Sets</span>
              <div className="flex items-center gap-2">
                <button aria-label={`Remove a set from ${ex.name}`} disabled={locked} className="flex size-11 items-center justify-center rounded-xl border border-line bg-surface disabled:opacity-30" onClick={() => edit((s, l) => changeSets(s, l, b.id, -1, k))}><Icon name="minus" size={18} /></button>
                <span className="w-6 text-center font-bold tabular-nums">{n}</span>
                <button aria-label={`Add a set to ${ex.name}`} disabled={locked} className="flex size-11 items-center justify-center rounded-xl border border-line bg-surface disabled:opacity-30" onClick={() => edit((s, l) => changeSets(s, l, b.id, 1, k))}><Icon name="plus" size={18} /></button>
              </div>
            </div>
          )}
          <div className="grid grid-cols-2 gap-2 text-xs">
            {col('weight') && <p className="rounded-xl bg-surface p-2"><span className="block text-muted">Weight</span><b>{noLoad ?? fmtWeight(log.plan[0].kg, units)}</b></p>}
            {col('rest') && <Num label="Rest (s)" value={extra.restSec} ph={String(b.restSec)} disabled={locked} onChange={(v) => setExt({ restSec: v })} />}
            {col('move') && <Num label="Move time (s)" value={extra.moveSec} ph={String(b.moveSec || 20)} disabled={locked} onChange={(v) => setExt({ moveSec: v })} />}
            {col('work') && <Num label="Work time (s)" value={extra.workSec} ph="40" disabled={locked} onChange={(v) => setExt({ workSec: v })} />}
            {col('speed') && <Txt label="Speed and incline" value={`${extra.speed ?? ''}`} disabled={locked} onChange={(v) => setExt({ speed: v })} />}
            {col('tempo') && <Txt label="Tempo" value={extra.tempo ?? ''} ph="3-1-1" disabled={locked} onChange={(v) => setExt({ tempo: v })} />}
            {col('effort') && <Txt label="Effort left (reps)" value={extra.effort ?? ''} ph="2" disabled={locked} onChange={(v) => setExt({ effort: v })} />}
            {col('notes') && <div className="col-span-2"><Txt label="Notes (stay on this phone)" value={extra.note ?? ''} disabled={locked} onChange={(v) => setExt({ note: v })} /></div>}
          </div>
          {!live && !locked && b.part === 'workout' && b.kind === 'straight' && (
            <div className="flex flex-wrap gap-2">
              <Button size="sm" variant="secondary" onClick={() => edit((s, l) => linkWithNext(s, l, b.id))}>Link with next (circuit)</Button>
              <Button size="sm" variant="secondary" aria-label={`Move ${ex.name} up`} onClick={() => edit((s, l) => ({ session: s, layout: moveBlock(l, b.id, -1) }))}>Move up</Button>
              <Button size="sm" variant="secondary" aria-label={`Move ${ex.name} down`} onClick={() => edit((s, l) => ({ session: s, layout: moveBlock(l, b.id, 1) }))}>Move down</Button>
            </div>
          )}
          {b.kind === 'circuit' && <Badge>Part of a circuit</Badge>}
        </div>
      )}
    </div>
  )
}

function Num({ label, value, ph, disabled, onChange }: { label: string; value?: number; ph: string; disabled: boolean; onChange: (v: number | undefined) => void }) {
  return (
    <label className="rounded-xl bg-surface p-2"><span className="block text-muted">{label}</span>
      <input inputMode="numeric" disabled={disabled} value={value ?? ''} placeholder={ph} aria-label={label}
        onChange={(e) => { const v = e.target.value.replace(/\D/g, ''); onChange(v === '' ? undefined : Math.min(600, Number(v))) }}
        className="mt-1 min-h-9 w-full rounded-lg border border-line bg-surface2 px-2 text-sm font-semibold outline-none focus:border-accent" /></label>
  )
}
function Txt({ label, value, ph, disabled, onChange }: { label: string; value: string; ph?: string; disabled: boolean; onChange: (v: string) => void }) {
  return (
    <label className="rounded-xl bg-surface p-2"><span className="block text-muted">{label}</span>
      <input disabled={disabled} value={value} placeholder={ph} maxLength={200} aria-label={label} onChange={(e) => onChange(e.target.value)}
        className="mt-1 min-h-9 w-full rounded-lg border border-line bg-surface2 px-2 text-sm font-semibold outline-none focus:border-accent" /></label>
  )
}
