import { useId, useState, type ReactNode } from 'react'
import { createPortal } from 'react-dom'
import { ABS_MOVES, type AbsHard, type AbsKind } from '../data/abs'
import { getExercise } from '../data/exercises'
import { HOW, PACE, ROUNDS, absSteps, stepsTime } from '../lib/abs'
import { fmtMinutes } from '../lib/blocks'
import { ABS_NAME_MAX, MOST_MOVES, absCaution, absNameTaken, absTouched, addMoves, moveBy, movesToPick, saveAbs, swapMove, type AbsDraft } from '../lib/myabs'
import type { GenProfile } from '../lib/program'
import { toast } from '../lib/toast'
import type { Profile } from '../lib/types'
import { useStore } from '../store'
import { Sheet } from './food'
import Icon from './Icon'
import { Button, Card, Chip, IconButton, Screen, Segmented, cx, inputCls } from './ui'

type Body = Pick<GenProfile, 'equipment' | 'gear' | 'injuries'>
const KIND: Record<AbsKind, string> = { brace: 'Holds and planks', curl: 'Crunches', legs: 'Lower abs', side: 'Side abs', back: 'Back and glutes' }

/** What a move is, in words, without leaving the page. */
function HowTo({ id, open }: { id: string; open: boolean }) {
  const ex = getExercise(id)
  if (!open) return null
  return <div className="rise mt-2 rounded-2xl bg-surface2 p-3 text-sm"><ol className="list-decimal space-y-1 pl-5">{ex.steps.map((s) => <li key={s}>{s}</li>)}</ol><p className="mt-2 text-muted">{ex.tips.join(' ')}</p></div>
}
const facts = (id: string, body: Body) => [HOW[ABS_MOVES[id].how], ...(ABS_MOVES[id].sides ? [`each ${ABS_MOVES[id].sides}`] : []), `${PACE[ABS_MOVES[id].hard].label} level`, absCaution(id, body)].filter(Boolean).join(' · ')

/** All moves on one screen. Ticks to add many, or one tap to swap. */
function PickMoves({ p, hard, body, used, instead, onPick, onClose }: { p: Profile; hard: AbsHard; body: Body; used: string[]; /** the move they want to swap */ instead?: string; onPick: (ids: string[]) => void; onClose: () => void }) {
  const [kind, setKind] = useState<AbsKind | 'all'>('all'), [find, setFind] = useState(''), [ticked, setTicked] = useState<string[]>([]), [how, setHow] = useState<string>()
  const room = MOST_MOVES - used.length, word = find.trim().toLowerCase()
  const list = movesToPick(p, hard, body, instead).filter((id) => !used.includes(id) && (kind === 'all' || ABS_MOVES[id].kind === kind) && (!word || getExercise(id).name.toLowerCase().includes(word)))
  // a tick is a yes, so Back keeps them too
  const close = () => { if (ticked.length) onPick(ticked); onClose() }
  const tap = (id: string) => { if (instead) { onPick([id]); onClose() } else setTicked(ticked.includes(id) ? ticked.filter((x) => x !== id) : ticked.length < room ? [...ticked, id] : ticked) }
  return createPortal(
    <Sheet title={instead ? `Swap ${getExercise(instead).name}` : 'Add moves'} onClose={close}>
      <p className="text-sm text-muted">{instead ? 'Tap the move you want to do instead. The closest ones come first.' : 'Tick every move you want. They all go in together.'}</p>
      <input className={inputCls} type="search" aria-label="Search moves" placeholder="Search, for example plank" value={find} onChange={(e) => setFind(e.target.value)} />
      <div className="flex flex-wrap gap-2" role="group" aria-label="Kind of move"><Chip on={kind === 'all'} onClick={() => setKind('all')}>All</Chip>{(Object.keys(KIND) as AbsKind[]).map((k) => <Chip key={k} on={kind === k} onClick={() => setKind(k)}>{KIND[k]}</Chip>)}</div>
      <ul className="space-y-2">{list.map((id) => {
        const on = ticked.includes(id), name = getExercise(id).name
        return (
          <li key={id} className={cx('rounded-2xl border p-2', on ? 'border-accent bg-accent/15' : 'border-line bg-surface')}>
            <div className="flex items-center gap-2">
              <button type="button" {...(instead ? {} : { role: 'checkbox', 'aria-checked': on })} aria-label={instead ? `Use ${name}` : name} onClick={() => tap(id)} className="flex min-h-11 min-w-0 flex-1 items-center gap-3 px-1 text-left">
                <span aria-hidden className={cx('flex size-6 shrink-0 items-center justify-center rounded-lg border-2', on ? 'border-accent bg-accent text-accent-ink' : 'border-muted')}>{on ? <Icon name="check" size={14} strokeWidth={3} /> : instead && <Icon name="swap" size={12} />}</span>
                <span className="min-w-0"><span className="block break-words font-semibold">{name}</span><span className="block text-sm text-muted">{facts(id, body)}</span></span>
              </button>
              <IconButton icon="info" label={`How to do ${name}`} aria-expanded={how === id} className="shrink-0" onClick={() => setHow(how === id ? undefined : id)} />
            </div>
            <HowTo id={id} open={how === id} />
          </li>
        )
      })}</ul>
      {!list.length && <p className="text-sm">No move found. Try another word, or tap All.</p>}
      {!instead && (
        <div className="sticky bottom-0 -mx-4 border-t border-line bg-bg px-4 pb-[max(0.75rem,env(safe-area-inset-bottom))] pt-3">
          <p role="status" className="mb-2 text-sm text-muted">{ticked.length ? ticked.map((id) => getExercise(id).name).join(', ') : 'Nothing ticked yet.'}{ticked.length >= room ? ` ${MOST_MOVES} moves is the most.` : ''}</p>
          <Button size="lg" block onClick={close}>{ticked.length ? `Add ${ticked.length} ${ticked.length === 1 ? 'move' : 'moves'}` : 'Close'}</Button>
        </div>
      )}
    </Sheet>, document.body)
}

/** Change any ab workout, or make one: swap, add, take out, put in order, name it and save it. */
export default function AbsEditor({ d, p, hard, body, pace, onStart, onLeave }: { d: AbsDraft; p: Profile; hard: AbsHard; body: Body; /** the pace buttons */ pace: ReactNode; onStart: (name: string, moves: string[]) => void; onLeave: () => void }) {
  const { myAbs, setMyAbs, setAbsDraft } = useStore(), field = useId()
  const [pick, setPick] = useState<number | 'add'>(), [how, setHow] = useState<string>()
  const saved = myAbs.find((w) => w.id === d.id), name = d.name.trim(), taken = !!name && absNameTaken(myAbs, name, d.id), touched = absTouched(d, myAbs), empty = !d.moves.length
  // kept after every change, so nothing is lost when the app closes
  const moves = (m: string[]) => setAbsDraft({ ...d, moves: m })
  const save = (asNew = false) => {
    setMyAbs((l) => saveAbs(l, asNew ? { ...d, id: undefined } : d, Date.now()))
    setAbsDraft(undefined)
    toast(`${name} is saved.`)
    onLeave()
  }
  const newName = !!saved && name.toLowerCase() !== saved.name.toLowerCase()
  return (
    <Screen kicker="Quick abs" title={saved ? `Edit ${saved.name}` : d.base ? `Change ${d.base}` : 'Create your own'} subtitle={d.base ? 'The one in the list stays as it is.' : undefined}>
      <Card>
        <h2 className="font-bold">{empty ? 'No moves yet' : `${d.moves.length} ${d.moves.length === 1 ? 'move' : 'moves'}, ${ROUNDS} rounds, ${fmtMinutes(stepsTime(absSteps(d.moves, hard)))}`}</h2>
        <p className="mt-1 text-sm text-muted">{empty ? 'Add the moves you like. You do every one once, rest, and go again.' : 'You do every move once in this order, rest, and go again.'}</p>
        <ol className="mt-3 space-y-2" aria-label="Moves in this workout">{d.moves.map((id, i) => {
          const n = getExercise(id).name
          return (
            <li key={id} className="rounded-2xl border border-line bg-surface2 p-3">
              <button type="button" aria-expanded={how === id} aria-label={`How to do ${n}`} onClick={() => setHow(how === id ? undefined : id)} className="flex min-h-11 w-full items-center gap-2 text-left">
                <span className="w-6 shrink-0 font-bold text-accent">{i + 1}</span><span className="min-w-0 flex-1"><span className="block break-words font-semibold">{n}</span><span className="block text-sm text-muted">{facts(id, body)}</span></span><Icon name={how === id ? 'up' : 'down'} size={16} />
              </button>
              <HowTo id={id} open={how === id} />
              <div className="mt-2 flex flex-wrap items-center gap-2">
                <Button size="sm" variant="secondary" icon="swap" aria-label={`Swap ${n}`} onClick={() => setPick(i)}>Swap</Button>
                <IconButton icon="up" label={`Move ${n} up`} disabled={!i} onClick={() => moves(moveBy(d.moves, i, -1))} />
                <IconButton icon="down" label={`Move ${n} down`} disabled={i === d.moves.length - 1} onClick={() => moves(moveBy(d.moves, i, 1))} />
                <IconButton icon="x" label={`Take out ${n}`} onClick={() => moves(d.moves.filter((x) => x !== id))} />
              </div>
            </li>
          )
        })}</ol>
        <Button block variant={empty ? 'primary' : 'secondary'} icon="plus" className="mt-3" disabled={d.moves.length >= MOST_MOVES} onClick={() => setPick('add')}>Add moves</Button>
        {d.moves.length >= MOST_MOVES && <p className="mt-2 text-sm">{MOST_MOVES} moves is the most. Take one out to add another.</p>}
        <div className="mt-4">{pace}</div>
      </Card>
      <Card tone="hero">
        <label className="block text-sm font-semibold" htmlFor={field}>Name of this ab workout</label>
        <input id={field} className={cx(inputCls, 'mt-1.5')} value={d.name} maxLength={ABS_NAME_MAX} placeholder={d.base ? `My ${d.base.toLowerCase()}` : 'Morning abs'} enterKeyHint="done" autoComplete="off" onChange={(e) => setAbsDraft({ ...d, name: e.target.value })} />
        {taken && <p role="status" className="mt-2 text-sm">You already have an ab workout with this name. Pick another one.</p>}
        {(empty || !name) && <p className="mt-2 text-sm text-muted">{empty ? 'Add at least one move to save it.' : 'Give it a name, and next time it is one tap.'}</p>}
        <div className="mt-3 grid gap-2">
          <Button block size="lg" disabled={empty || !name || taken || !touched} onClick={() => save()}>{saved ? 'Save the changes' : 'Save'}</Button>
          {newName && <Button block variant="secondary" disabled={empty || !name || taken} onClick={() => save(true)}>Save as a new one</Button>}
          <Button block variant="secondary" icon="play" disabled={empty} onClick={() => onStart(name || d.base || 'My abs', d.moves)}>{touched ? 'Start without saving' : 'Start'}</Button>
          <Button block variant="ghost" onClick={() => { setAbsDraft(undefined); onLeave() }}>{touched ? saved ? 'Undo my changes' : 'Do not keep it' : 'Back'}</Button>
        </div>
      </Card>
      {pick !== undefined && <PickMoves p={p} hard={hard} body={body} used={d.moves} instead={pick === 'add' ? undefined : d.moves[pick]} onPick={(ids) => moves(pick === 'add' ? addMoves(d.moves, ids) : swapMove(d.moves, pick, ids[0]))} onClose={() => setPick(undefined)} />}
    </Screen>
  )
}
export const PacePick = ({ value, options, onChange }: { value: AbsHard; options: AbsHard[]; onChange: (v: AbsHard) => void }) => <div><p className="mb-1 text-sm font-semibold">How hard?</p><Segmented label="How hard" value={String(value)} onChange={(v) => onChange(Number(v) as AbsHard)} options={options.map((x) => ({ v: String(x), label: PACE[x].label }))} /></div>
