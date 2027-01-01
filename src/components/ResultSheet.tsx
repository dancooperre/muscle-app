import { useState } from 'react'
import { createPortal } from 'react-dom'
import { TESTS, testOf, type TestId } from '../data/tests'
import { addResult, example, readResult, showResult, standing, testsFor } from '../lib/results'
import type { SportPick } from '../lib/sportplan'
import { toast } from '../lib/toast'
import { okDay } from '../lib/typedmax'
import { ymd } from '../lib/week'
import { useStore } from '../store'
import { Sheet } from './food'
import { Button, Chip, Field, Segmented, inputCls } from './ui'

const UNIT = { sec: 'seconds', time: 'minutes and seconds', m: 'meters', reps: 'reps' } as const
/** Type in a result they already have. After Save the next test of their sport is ready. */
export default function ResultSheet({ start, sport, onClose }: { start?: TestId; sport?: SportPick | null; onClose: () => void }) {
  const { results, setResults, units } = useStore(), today = ymd(new Date())
  const [ids] = useState(() => testsFor(sport, results))
  const [all, setAll] = useState(false), own = start && !ids.includes(start) ? [start, ...ids] : ids, list = all ? [...own, ...TESTS.map((t) => t.id).filter((x) => !own.includes(x))] : own
  const [id, setId] = useState<TestId>(start ?? list[0])
  const [text, setText] = useState(''), [hand, setHand] = useState(true), [date, setDate] = useState(today), [msg, setMsg] = useState<string>(), [done, setDone] = useState<TestId[]>([])
  const t = testOf(id), unit = t.unit === 'cm' ? (units === 'imperial' ? 'inches' : 'centimeters') : t.unit === 'sec' && t.range[1] > 60 ? 'seconds, or minutes and seconds' : UNIT[t.unit], day = okDay(date, today)
  const save = () => {
    const v = readResult(t, text, units)
    if (!day) return
    if (v === undefined) return setMsg(`That does not look right. Type it in ${unit}, like ${example(t, units)}.`)
    const before = standing(id, results[id])?.best, r = { d: date, v, ...(t.timed && hand ? { hand: true } : {}) }
    setResults((x) => addResult(x, id, r))
    const best = before && !!before.hand === !!r.hand && (t.low ? v < before.v : v > before.v)
    toast(`${t.label} saved: ${showResult(t, v, units)}${t.timed ? `, ${hand ? 'stopwatch' : 'lasers'}` : ''}.${best ? ' Your best so far!' : ''}`)
    const had = [...done, id], next = start ? undefined : own.find((x) => !had.includes(x))
    if (!next) return onClose()
    setDone(had); setId(next); setText(''); setMsg(undefined)
  }
  return createPortal(
    <Sheet title="Add a test result" onClose={onClose}>
      {done.length > 0 && <div className="flex items-center gap-3 rounded-2xl border border-accent/60 bg-accent/10 p-3"><p className="min-w-0 flex-1 text-sm font-semibold">Saved. Next: {t.label}</p><Button size="sm" variant="secondary" onClick={onClose}>I'm done</Button></div>}
      <div role="group" aria-label="Which test" className="flex flex-wrap gap-2">{list.map((x) => <Chip key={x} on={x === id} onClick={() => { setId(x); setText(''); setMsg(undefined) }}>{testOf(x).label}</Chip>)}{!all && <Chip on={false} onClick={() => setAll(true)}>Other tests</Chip>}</div>
      <p className="text-sm text-muted">{t.how}</p>
      <Field label={`Your result in ${unit}`}><input className={inputCls} inputMode={t.unit === 'time' || (t.unit === 'sec' && t.range[1] > 60) ? 'text' : 'decimal'} autoComplete="off" placeholder={example(t, units)} value={text} onChange={(e) => { setText(e.target.value); setMsg(undefined) }} /></Field>
      {msg && <p role="alert" className="text-sm text-danger">{msg}</p>}
      {t.timed && <div><p className="mb-1.5 text-sm font-medium text-muted">How was it timed?</p><Segmented label="How was it timed?" value={hand ? 'hand' : 'laser'} onChange={(v) => setHand(v === 'hand')} options={[{ v: 'hand', label: 'Stopwatch' }, { v: 'laser', label: 'Lasers' }]} /><p className="mt-1.5 text-sm text-muted">{hand ? 'Someone started and stopped a watch or a phone.' : 'Timing gates or another automatic timer started and stopped it.'}</p></div>}
      <Field label="Which day?"><input type="date" className={inputCls} min="2000-01-01" max={today} value={date} onChange={(e) => setDate(e.target.value)} /></Field>
      {!day && <p role="status" className="text-sm text-danger">Pick today or a day before it.</p>}
      <Button block disabled={!text.trim() || !day} onClick={save}>Save</Button>
    </Sheet>, document.body)
}
