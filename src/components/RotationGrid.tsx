import { useRef, useState, type ReactNode } from 'react'
import type { Exercise } from '../data/exercises'
import type { Loadout } from '../lib/loading'
import type { GenProfile } from '../lib/program'
import { COLUMNS, readyComplex, type Dir } from '../lib/grid'
import AddSheet from './AddSheet'
import Icon from './Icon'
import Thumb from './Thumb'
import { Button, Chip, Why, cx } from './ui'

export interface GridCell { key: string; ex: Exercise; line: string }
export interface GridRow {
  id: string
  rounds: number
  /** muscles and minutes, under the name of the row */
  note: string
  cells: GridCell[]
  /** what else can be done with this row, shown under Change */
  extra?: ReactNode
  /** a kettlebell complex: one bell, no pause between the moves */
  complex?: boolean
}
interface Props {
  rows: GridRow[]
  gp: GenProfile
  loadout: Loadout
  used: string[]
  /** the first exercise of a workout can not be taken out when nothing would be left */
  keepOne?: boolean
  onAdd: (rowId: string | undefined, exIds: string[], complex?: boolean) => void
  /** kettlebell complex on or off for a row where that is possible */
  onComplex: (rowId: string, on: boolean) => void
  canComplex: (rowId: string) => boolean
  onRounds: (rowId: string, delta: 1 | -1) => void
  onMoveRow: (rowId: string, dir: -1 | 1) => void
  onRemoveRow: (rowId: string) => void
  onMoveCell: (key: string, dir: Dir) => void
  canMoveCell: (key: string, dir: Dir) => boolean
  /** everything about one exercise, shown under its row */
  panel: (key: string, close: () => void) => ReactNode
  /** drag a cell onto another row (a mouse only: every move has a button too) */
  onDrop?: (key: string, rowId: string) => void
}
const ARROWS: { dir: Dir; label: string; icon: 'back' | 'up' | 'down'; turn?: string }[] = [
  { dir: 'left', label: 'left', icon: 'back' }, { dir: 'right', label: 'right', icon: 'back', turn: 'rotate-180' },
  { dir: 'up', label: 'to the rotation above', icon: 'up' }, { dir: 'down', label: 'to the rotation below', icon: 'down' },
]
const square = 'flex size-11 items-center justify-center rounded-xl border border-line bg-surface disabled:opacity-30'

/** Rotations as a grid: across are the exercises of one rotation, down is the next one. Rows and exercises can be added and deleted. */
export default function RotationGrid({ rows, gp, loadout, used, keepOne, onAdd, onComplex, canComplex, onRounds, onMoveRow, onRemoveRow, onMoveCell, canMoveCell, panel, onDrop }: Props) {
  const [sel, setSel] = useState<string>()
  const [tools, setTools] = useState<string>()
  const [adding, setAdding] = useState<{ row?: string; n: number; complex?: boolean }>()
  const ready = readyComplex(gp, loadout, used)
  const [over, setOver] = useState<string>()
  const drag = useRef<string>(undefined)
  const name = (n: number) => `Rotation ${n}`
  const empty = (row: string | undefined, n: number, col: number) => (
    <li key={`e${col}`} className="flex min-w-[4.4rem] flex-1 basis-0">
      <button onClick={() => setAdding({ row, n })} aria-label={`${name(n)}, place ${col}, empty. Add an exercise`} className="flex min-h-24 w-full items-center justify-center rounded-xl border-2 border-dashed border-line text-accent transition active:scale-[.97]"><Icon name="plus" size={20} /></button>
    </li>
  )
  const line = 'flex gap-1.5 overflow-x-auto pb-1'
  return (
    <div data-help="grid" className="space-y-3">
      {rows.map((r, i) => {
        const open = tools === r.id, chosen = r.cells.find((c) => c.key === sel), all = r.cells.length >= used.length
        return (
          <section key={r.id} aria-label={name(i + 1)} className={cx('rounded-2xl border p-2.5', over === r.id ? 'border-accent' : 'border-accent/40')}
            onDragOver={onDrop && ((e) => { if (drag.current) { e.preventDefault(); setOver(r.id) } })} onDragLeave={onDrop && (() => setOver(undefined))}
            onDrop={onDrop && ((e) => { e.preventDefault(); setOver(undefined); if (drag.current && !r.cells.some((c) => c.key === drag.current)) onDrop(drag.current, r.id); drag.current = undefined })}>
            <div className="flex items-center justify-between gap-2">
              <div className="min-w-0"><h3 className="font-bold text-accent">{name(i + 1)} · {r.rounds} {r.cells.length > 1 ? (r.rounds === 1 ? 'round' : 'rounds') : r.rounds === 1 ? 'set' : 'sets'}</h3><p className="text-sm text-muted">{r.complex ? 'Kettlebell complex · ' : ''}{r.note}</p>{r.complex && <p className="text-sm">Do every move with the same bell. Put it down only at the end of the round.</p>}</div>
              <button onClick={() => setTools(open ? undefined : r.id)} aria-expanded={open} aria-label={`Change ${name(i + 1)}`} className={cx('flex size-11 shrink-0 items-center justify-center rounded-xl', open ? 'bg-accent/15 text-accent' : 'text-accent')}><Icon name="edit" size={18} /></button>
            </div>
            {open && (
              <div className="rise mt-2 space-y-2 rounded-2xl bg-surface2 p-2.5">
                <div className="flex flex-wrap items-center gap-2">
                  <div role="group" aria-label={`Rounds of ${name(i + 1)}`} className="flex items-center gap-1">
                    <button className={square} aria-label="One round less" disabled={r.rounds <= 1} onClick={() => onRounds(r.id, -1)}><Icon name="minus" size={16} /></button>
                    <span className="min-w-16 text-center text-sm font-semibold" aria-live="polite">{r.rounds} {r.cells.length > 1 ? 'rounds' : 'sets'}</span>
                    <button className={square} aria-label="One round more" disabled={r.rounds >= 20} onClick={() => onRounds(r.id, 1)}><Icon name="plus" size={16} /></button>
                  </div>
                  <button className={square} aria-label={`Move ${name(i + 1)} up`} disabled={i === 0} onClick={() => onMoveRow(r.id, -1)}><Icon name="up" size={18} /></button>
                  <button className={square} aria-label={`Move ${name(i + 1)} down`} disabled={i === rows.length - 1} onClick={() => onMoveRow(r.id, 1)}><Icon name="down" size={18} /></button>
                </div>
                <div className="flex flex-wrap gap-2">
                  <Button size="sm" variant="secondary" icon="plus" onClick={() => setAdding({ row: r.id, n: i + 1 })}>Add exercises</Button>
                  <Button size="sm" variant="danger" disabled={keepOne && all} onClick={() => { setTools(undefined); setSel(undefined); onRemoveRow(r.id) }}>Delete rotation</Button>
                </div>
                {canComplex(r.id) && <Chip on={!!r.complex} onClick={() => onComplex(r.id, !r.complex)}>Kettlebell complex</Chip>}
                {r.extra}
              </div>
            )}
            <ul className={cx(line, 'mt-2')} aria-label={`Exercises in ${name(i + 1)}`}>
              {r.cells.map((c) => (
                <li key={c.key} className={cx('flex flex-1 basis-0', r.cells.length > COLUMNS ? 'min-w-[5.4rem]' : 'min-w-[4.4rem]')}>{/* wider when there are more than fit, so the last one peeks out and people slide */}
                  <button draggable={!!onDrop} onDragStart={(e) => { drag.current = c.key; e.dataTransfer.setData('text/plain', c.key); e.dataTransfer.effectAllowed = 'move' }} onDragEnd={() => { drag.current = undefined; setOver(undefined) }}
                    onClick={() => setSel(sel === c.key ? undefined : c.key)} aria-expanded={sel === c.key} aria-label={`${c.ex.name}, ${c.line}`}
                    className={cx('flex min-h-24 w-full flex-col items-center gap-1 rounded-xl border px-1 py-1.5 text-center transition active:scale-[.97]', sel === c.key ? 'border-accent bg-accent/15' : 'border-line bg-surface2')}>
                    <Thumb ex={c.ex} />
                    <span className="w-full break-words text-xs font-semibold leading-tight">{c.ex.name}</span>
                    <span className="mt-auto w-full text-xs leading-tight text-muted">{c.line.replace(/(\d) (?=lb|kg)/, "$1\u00a0")}</span>
                  </button>
                </li>
              ))}
              {Array.from({ length: Math.max(0, COLUMNS - r.cells.length) }, (_, k) => empty(r.id, i + 1, r.cells.length + k + 1))}
            </ul>
            {chosen && (
              <div className="rise mt-2 rounded-2xl bg-surface2 p-3">
                <div className="flex items-start justify-between gap-2"><p className="min-w-0 pt-2 font-bold">{chosen.ex.name}</p><button aria-label="Close" onClick={() => setSel(undefined)} className="flex size-11 shrink-0 items-center justify-center text-muted"><Icon name="x" size={18} /></button></div>
                <div className="mb-2 flex flex-wrap items-center gap-2" role="group" aria-label={`Move ${chosen.ex.name}`}>
                  <span className="hidden text-sm text-muted min-[360px]:inline">Move</span>
                  {ARROWS.map((a) => <button key={a.dir} className={square} aria-label={`Move ${chosen.ex.name} ${a.label}`} disabled={!canMoveCell(chosen.key, a.dir)} onClick={() => onMoveCell(chosen.key, a.dir)}><Icon name={a.icon} size={18} className={a.turn} /></button>)}
                </div>
                {panel(chosen.key, () => setSel(undefined))}
              </div>
            )}
          </section>
        )
      })}
      {rows.length === 0
        ? <section aria-label={name(1)} className="rounded-2xl border border-line p-2.5"><h3 className="font-bold text-accent">{name(1)}</h3><ul className={cx(line, 'mt-2')}>{Array.from({ length: COLUMNS }, (_, k) => empty(undefined, 1, k + 1))}</ul></section>
        : <Button block variant="secondary" icon="plus" onClick={() => setAdding({ n: rows.length + 1 })}>Add a rotation</Button>}
      {gp.equipment.includes('kettlebells') && (
        <div className="rounded-2xl bg-surface2 p-3">
          <p className="font-semibold">Kettlebell complex</p>
          <p className="text-sm text-muted">A row of kettlebell moves with one bell, and no pause between them.</p>
          <div className="mt-2 flex flex-wrap gap-2">
            <Button size="sm" variant="secondary" icon="plus" onClick={() => setAdding({ n: rows.length + 1, complex: true })}>Build a complex</Button>
            {ready.length > 2 && <Button size="sm" variant="ghost" onClick={() => onAdd(undefined, ready, true)}>Make me one</Button>}
          </div>
          <Why>You do 6 reps of each move, on each side for one-arm moves, and rest after the whole row. The move you are weakest at picks the weight, because the bell stays the same. Stop the round when your form slips.</Why>
        </div>
      )}
      {adding && <AddSheet title={adding.complex ? 'Build a kettlebell complex' : `Add to ${name(adding.n).toLowerCase()}`} complex={adding.complex} used={used} have={rows.find((r) => r.id === adding.row)?.cells.length ?? 0} gp={gp} loadout={loadout} onClose={() => setAdding(undefined)} onAdd={(ids) => onAdd(adding.row, ids, adding.complex)} />}
    </div>
  )
}
