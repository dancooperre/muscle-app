import { useState } from 'react'
import { clock, minsOf } from '../lib/dayline'
import { isTime } from '../lib/freetime'
import { KINDS_FOR, READY, START_NAME, type SleepStart } from '../lib/sleepplan'
import { toast } from '../lib/toast'
import { useStore } from '../store'
import Icon from './Icon'
import { Button, Card, Chip, Field, inputCls } from './ui'

const DAYS = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'], grid = 'grid grid-cols-[repeat(auto-fill,minmax(3.75rem,1fr))] gap-1.5'
const FIRST: Record<SleepStart['kind'], number[]> = { work: [0, 1, 2, 3, 4], school: [0, 1, 2, 3, 4], sport: [], other: [] }
const daysText = (d: number[]) => (d.length === 7 ? 'Every day' : d.join() === '0,1,2,3,4' ? 'Monday to Friday' : d.join() === '5,6' ? 'Weekends' : d.map((x) => DAYS[x]).join(', '))
const long = (m: number) => (m < 60 ? `${m} min` : m === 60 ? '1 hour' : m === 75 ? '1¼ hours' : m === 90 ? '1½ hours' : `${m / 60} hours`)

/** Everything they must be on time for: work, school, practice, games. Each one with its own days and times. */
export default function SleepStarts({ minor }: { minor: boolean }) {
  const { planner, setPlanner } = useStore(), list = planner.starts ?? []
  const [open, setOpen] = useState<string>(), kinds = KINDS_FOR(minor)
  const save = (l: SleepStart[], say: string) => { setPlanner({ starts: l.length ? l : undefined, nights: undefined }); setOpen(undefined); toast(say) }
  return (
    <Card>
      <h2 className="font-bold">What do you have to be on time for?</h2>
      <p className="mt-1 text-sm text-muted">{minor ? 'School, practice, games or a job.' : 'Work, sports, school or taking the kids.'} We work out when to get up and when to go to bed.</p>
      <ul className="mt-2 divide-y divide-line">
        {list.map((s) => (
          <li key={s.id}>{open === s.id ? <Form first={s} kinds={kinds} onCancel={() => setOpen(undefined)} onSave={(x) => save(list.map((y) => (y.id === s.id ? x : y)), 'Saved. Your sleep schedule is up to date.')} onDelete={() => save(list.filter((y) => y.id !== s.id), 'Deleted. Your sleep schedule is up to date.')} />
            : <button className="flex min-h-14 w-full items-center gap-3 py-2 text-left" onClick={() => setOpen(s.id)}><span className="min-w-0 flex-1"><span className="block font-semibold">{START_NAME[s.kind]}, {clock(minsOf(s.start))}{s.end && ` to ${clock(minsOf(s.end))}`}</span><span className="block text-sm text-muted">{daysText(s.days)}, up {long(s.ready)} before</span></span><Icon name="edit" size={18} className="shrink-0 text-accent" /></button>}</li>
        ))}
      </ul>
      {open === 'new' ? <Form kinds={kinds} onCancel={() => setOpen(undefined)} onSave={(x) => save([...list, x], 'Saved. Your sleep schedule is ready.')} />
        : !open && list.length < 20 && <Button block variant={list.length ? 'secondary' : 'primary'} icon="plus" className="mt-3" onClick={() => setOpen('new')}>{list.length ? 'Add another one' : 'Add a time'}</Button>}
    </Card>
  )
}

function Form({ first, kinds, onSave, onCancel, onDelete }: { first?: SleepStart; kinds: ReturnType<typeof KINDS_FOR>; onSave: (s: SleepStart) => void; onCancel: () => void; onDelete?: () => void }) {
  const [kind, setKind] = useState<SleepStart['kind'] | undefined>(first?.kind), [days, setDays] = useState(first?.days ?? []), [picked, setPicked] = useState(!!first)
  const [start, setStart] = useState(first?.start ?? ''), [end, setEnd] = useState(first?.end ?? ''), [ready, setReady] = useState(first?.ready ?? 60), [home, setHome] = useState(first?.home ?? 60)
  const sport = kind === 'sport', ok = !!kind && days.length > 0 && isTime(start) && (!end || (isTime(end) && end !== start))
  const lateEnd = isTime(end) && isTime(start) && (minsOf(end) >= 1080 || end < start)
  const mins = (id: string, title: string, v: number, set: (n: number) => void) => <><p id={id} className="mt-4 text-sm font-semibold">{title}</p><div role="group" aria-labelledby={id} className={`mt-1.5 ${grid}`}>{READY.map((m) => <Chip key={m} className="px-1!" on={v === m} onClick={() => set(m)}>{long(m)}</Chip>)}</div></>
  return (
    <div className="my-3 rounded-2xl bg-surface2 p-3">
      <p id="ss-kind" className="text-sm font-semibold">What is it?</p>
      <div role="group" aria-labelledby="ss-kind" className="mt-1.5 flex flex-wrap gap-1.5">{kinds.map((k) => <Chip key={k.value} on={kind === k.value} onClick={() => { setKind(k.value); if (!picked) setDays(FIRST[k.value]) }}>{k.label}</Chip>)}</div>
      {kind && <>
        <p id="ss-days" className="mt-4 text-sm font-semibold">Which days?</p>
        <div role="group" aria-labelledby="ss-days" className={`mt-1.5 ${grid}`}>{DAYS.map((d, i) => <Chip key={d} className="px-1!" on={days.includes(i)} onClick={() => { setPicked(true); setDays(days.includes(i) ? days.filter((x) => x !== i) : [...days, i].sort((a, b) => a - b)) }}>{d}</Chip>)}</div>
        <div className="mt-4 grid grid-cols-[repeat(auto-fit,minmax(8rem,1fr))] gap-3">
          <Field label="Starts at"><input type="time" className={inputCls} value={start} onChange={(e) => setStart(e.target.value)} /></Field>
          <Field label="Ends at (if you know)"><input type="time" className={inputCls} value={end} onChange={(e) => setEnd(e.target.value)} /></Field>
        </div>
        {sport && <p className="mt-2 text-sm text-muted">Practice and games at other times? Add each one on its own.</p>}
        {mins('ss-ready', 'How long before do you get up? Count getting ready, eating and getting there.', ready, setReady)}
        {lateEnd && mins('ss-home', 'How long after it ends can you be in bed? Count getting home and winding down.', home, setHome)}
        <Button block className="mt-4" disabled={!ok} onClick={() => onSave({ id: first?.id ?? `s${Date.now().toString(36)}`, kind, days, start, ...(end ? { end } : {}), ready, home })}>Save</Button>
      </>}
      <div className="mt-2 flex flex-wrap gap-2"><Button size="sm" variant="ghost" onClick={onCancel}>Cancel</Button>{onDelete && <Button size="sm" variant="ghost" onClick={onDelete}>Delete</Button>}</div>
    </div>
  )
}
