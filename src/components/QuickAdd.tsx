import { useState } from 'react'
import { createPortal } from 'react-dom'
import { getExercise } from '../data/exercises'
import { countText } from '../data/mainlifts'
import { loadableFor } from '../lib/loading'
import { rangeFor } from '../lib/program'
import { floorLoad } from '../lib/spot'
import { needsAdult, pctFor, startFromMax } from '../lib/strength'
import { MAX_LIFTS, TABLE, okDay, repsOnly } from '../lib/typedmax'
import { shortDate } from '../lib/timeset'
import { fmtMax, fmtWeight, readWeight, showWeight, weightUnit } from '../lib/units'
import { ymd } from '../lib/week'
import { useStore } from '../store'
import { toast } from '../lib/toast'
import BodyInput from './BodyInput'
import { Sheet } from './food'
import type { IconName } from './Icon'
import { Button, Field, IconButton, inputCls } from './ui'

/** The day it was. It never goes past today. */
function Day({ value, onChange }: { value: string; onChange: (d: string) => void }) {
  const today = ymd(new Date()), bad = !okDay(value, today)
  return (
    <div>
      <Field label="Which day?"><input type="date" className={inputCls} max={today} min="2000-01-01" value={value} aria-invalid={bad} onChange={(e) => onChange(e.target.value)} /></Field>
      {bad && <p role="status" className="mt-1 text-sm text-danger">Pick today or a day before it.</p>}
    </div>
  )
}

export function WeighSheet({ onClose }: { onClose: () => void }) {
  const { weights, units, profile, setWeight } = useStore()
  const [date, setDate] = useState(ymd(new Date()))
  const days = Object.keys(weights).sort(), last = days[days.length - 1], ok = okDay(date)
  return createPortal(
    <Sheet title="Weigh in" onClose={onClose}>
      <p className="text-sm text-muted">{last ? `Last time: ${fmtWeight(weights[last], units)} on ${shortDate(last)}. ` : ''}Best in the morning, before you eat.</p>
      <Day value={date} onChange={setDate} />
      {ok && <div><label htmlFor="weigh-any" className="mb-1 block text-sm font-semibold">Your weight</label><BodyInput key={`${date}${units}`} open name={date === ymd(new Date()) ? 'Weight' : `Weight on ${shortDate(date)}`} id="weigh-any" kind="weight" units={units} value={weights[date]} hint={last ? weights[last] : profile.weightKg} onSave={(v) => { setWeight(date, v); onClose() }} /></div>}
      {days.length > 0 && <div><h2 className="font-bold">Your last weigh-ins</h2><ul className="mt-1 divide-y divide-line">{days.slice(-6).reverse().map((d) => <li key={d}><button className="flex min-h-11 w-full items-center justify-between gap-3 text-left" onClick={() => setDate(d)}><span>{shortDate(d)}</span><span className="font-semibold tabular-nums">{fmtWeight(weights[d], units)}</span></button></li>)}</ul><p className="mt-1 text-sm text-muted">Tap one to fix it.</p></div>}
      <Button block variant="secondary" onClick={onClose}>Close</Button>
    </Sheet>, document.body)
}

/** After one of these the next one is ready to type. */
const BIG = ['bench-press', 'back-squat', 'deadlift', 'overhead-press']

export function MaxSheet({ exId, onClose }: { exId?: string; onClose: () => void }) {
  const { units, profile, typedMax, maxes, addTyped, removeTyped } = useStore()
  const [id, setId] = useState(MAX_LIFTS.some((e) => e.id === exId) ? exId! : 'bench-press')
  const [date, setDate] = useState(ymd(new Date()))
  const [text, setText] = useState('')
  const [reps, setReps] = useState(5)
  const [msg, setMsg] = useState<string>()
  const [done, setDone] = useState<string[]>([])
  const ex = getExercise(id), body = repsOnly(ex), list = loadableFor(ex.equipment, { units, platesKg: profile.platesKg ?? [], dumbbellsKg: profile.dumbbellsKg ?? [], kettlebellsKg: profile.kettlebellsKg ?? [] }), mine = [...typedMax].reverse().slice(0, 6)
  const save = () => {
    const v = body ? 0 : readWeight(Number(text.trim().replace(',', '.')), units)
    if (!okDay(date)) return
    if (!Number.isFinite(v) || v > 600 || (v <= 0 && !body)) return setMsg(`Type the weight in ${weightUnit(units)}, like ${showWeight(60, units)}.`)
    const kg = Math.round(v * 100) / 100, low = rangeFor(ex)[0]
    const target = !body && list.length ? { kg: startFromMax(kg, true, profile.level ?? 'new', list), reps: low } : undefined
    addTyped({ exId: id, date, kg, reps: body ? reps : 1, next: target })
    const used = target && useStore.getState().progress[id]?.kg === target.kg
    toast(used ? `Max saved. Your sets of ${low} are at ${fmtWeight(target.kg, units)}, about ${Math.round((target.kg / kg) * 100)}% of it.` : `${ex.name} saved.`)
    // on to the next big lift, and out after the last one or when they came for one exercise
    const had = [...done, id], next = exId || !BIG.includes(id) ? undefined : BIG.find((x) => !had.includes(x))
    if (!next) return onClose()
    setDone(had); setId(next); setText(''); setMsg(undefined)
    document.querySelector('[role=dialog]')?.scrollTo({ top: 0 })
  }
  return createPortal(
    <Sheet title="Add a new max" onClose={onClose}>
      {done.length > 0 && <div className="flex items-center gap-3 rounded-2xl border border-accent/60 bg-accent/10 p-3"><p className="min-w-0 flex-1 text-sm font-semibold">Saved. Next: {ex.name.toLowerCase()}</p><Button size="sm" variant="secondary" onClick={onClose}>I'm done</Button></div>}
      <p className="text-sm">{body ? 'Type the most clean reps you did in one set.' : <>A max is <b>1 rep</b>: the heaviest weight you lifted once with clean form.</>}</p>
      <form className="space-y-4" onSubmit={(e) => { e.preventDefault(); save() }}>
        <Field label="Exercise"><select className={inputCls} value={id} onChange={(e) => { setId(e.target.value); setMsg(undefined) }}>{MAX_LIFTS.map((e) => <option key={e.id} value={e.id}>{e.name}</option>)}</select></Field>
        {!body && <div><Field label={`Weight for 1 rep in ${weightUnit(units)}${ex.equipment === 'dumbbells' ? ', one dumbbell' : ''}`}><input inputMode="decimal" autoComplete="off" className={`${inputCls} text-xl font-bold`} value={text} onChange={(e) => { setText(e.target.value.replace(/[^\d.,]/g, '').slice(0, 6)); setMsg(undefined) }} /></Field><p className="mt-1 text-sm text-muted">{countText(ex, units)}</p></div>}
        {body && <div className="flex items-center justify-between gap-2"><span className="font-semibold">Clean reps</span><span className="flex items-center gap-2"><IconButton icon="minus" label="Fewer reps" type="button" disabled={reps <= 1} onClick={() => setReps(reps - 1)} /><span className="min-w-8 text-center text-xl font-bold tabular-nums" aria-live="polite">{reps}</span><IconButton icon="plus" label="More reps" type="button" disabled={reps >= 100} onClick={() => setReps(reps + 1)} /></span></div>}
        <Day value={date} onChange={setDate} />
        {!body && <p className="text-sm">Still have to try it? Warm up with lighter sets, stop when your form breaks{ex.equipment === 'barbell' && ex.spot !== 'none' ? ', and have a spotter or safety bars' : ''}{needsAdult(profile.age ?? 0) ? ', with a trained adult next to you' : ''}.</p>}
        <Button type="submit" block disabled={!okDay(date)}>Save</Button>
      </form>
      {msg && <p role="alert" className="text-sm text-danger">{msg}</p>}
      {!body && maxes[id]?.kg !== undefined && !msg && (
        <div className="rounded-2xl bg-surface2 p-3">
          <p className="font-bold">{maxes[id].real ? 'Your max now' : 'Estimated max now'}: {fmtMax(maxes[id].kg!, units)}</p>
          <p className="mt-1 text-sm text-muted">What it means for your sets, in weights you can load:</p>
          <ul className="mt-2 divide-y divide-line text-sm">{TABLE.map((r) => <li key={r} className="flex justify-between gap-3 py-1 tabular-nums"><span>{r} {r === 1 ? 'rep' : 'reps'}, {Math.round(pctFor(r) * 100)}%</span><b>{fmtWeight(floorLoad(list, maxes[id].kg! * pctFor(r)), units)}</b></li>)}</ul>
          <p className="mt-2 text-sm text-muted">These are the most you could do. Your workouts start lower, at 70 to 75%, so you leave a few reps and can build up.</p>
        </div>
      )}
      <p className="text-sm text-muted">Only the main lifts have a max. On cables, bands and other extra exercises, use the most weight you can do for the reps.</p>
      {mine.length > 0 && <div><h2 className="font-bold">What you typed in</h2><ul className="mt-1 divide-y divide-line">{mine.map((x) => <li key={x.id} className="flex items-center gap-2 py-1"><span className="min-w-0 flex-1"><span className="block font-semibold">{getExercise(x.exId).name}</span><span className="block text-sm text-muted">{x.kg > 0 ? `${fmtWeight(x.kg, units)} × ` : ''}{x.reps} {x.reps === 1 ? 'rep' : 'reps'}, {shortDate(x.date)}</span></span><IconButton icon="x" label={`Delete ${getExercise(x.exId).name} on ${shortDate(x.date)}`} onClick={() => removeTyped(x.id)} /></li>)}</ul></div>}
    </Sheet>, document.body)
}

interface B { label?: string; icon?: IconName; block?: boolean }
export function WeighButton({ label = 'Weigh in', icon = 'plus', block }: B) {
  const [open, setOpen] = useState(false)
  return <><Button size="sm" variant="secondary" icon={icon} block={block} onClick={() => setOpen(true)}>{label}</Button>{open && <WeighSheet onClose={() => setOpen(false)} />}</>
}
export function MaxButton({ label = 'Add a max', icon = 'plus', block, exId }: B & { exId?: string }) {
  const [open, setOpen] = useState(false)
  return <><Button size="sm" variant="secondary" icon={icon} block={block} onClick={() => setOpen(true)}>{label}</Button>{open && <MaxSheet exId={exId} onClose={() => setOpen(false)} />}</>
}
