import { useState } from 'react'
import { createPortal } from 'react-dom'
import { okDay } from '../lib/typedmax'
import { shortDate } from '../lib/timeset'
import { fmtWeight } from '../lib/units'
import { ymd } from '../lib/week'
import { useStore } from '../store'
import BodyInput from './BodyInput'
import { Sheet } from './food'
import type { IconName } from './Icon'
import { Button, Field, LinkButton, inputCls } from './ui'

/** The day it was. It never goes past today. */
export function Day({ value, onChange }: { value: string; onChange: (d: string) => void }) {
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
      {ok && <LinkButton to={`/scale?day=${date}`} size="sm" block>My scale shows more than weight</LinkButton>}
      {days.length > 0 && <div><h2 className="font-bold">Your last weigh-ins</h2><ul className="mt-1 divide-y divide-line">{days.slice(-6).reverse().map((d) => <li key={d}><button className="flex min-h-11 w-full items-center justify-between gap-3 text-left" onClick={() => setDate(d)}><span>{shortDate(d)}</span><span className="font-semibold tabular-nums">{fmtWeight(weights[d], units)}</span></button></li>)}</ul><p className="mt-1 text-sm text-muted">Tap one to fix it.</p></div>}
      <Button block variant="secondary" onClick={onClose}>Close</Button>
    </Sheet>, document.body)
}

interface B { label?: string; icon?: IconName; block?: boolean }
export function WeighButton({ label = 'Weigh in', icon = 'plus', block }: B) {
  const [open, setOpen] = useState(false)
  return <><Button size="sm" variant="secondary" icon={icon} block={block} onClick={() => setOpen(true)}>{label}</Button>{open && <WeighSheet onClose={() => setOpen(false)} />}</>
}
/** To the one place with every max. With `exId` that lift is open. */
export const MaxButton = ({ label = 'Maxes', icon = 'trophy', block, exId }: B & { exId?: string }) => <LinkButton to={exId ? `/maxes?lift=${exId}` : '/maxes'} size="sm" icon={icon} block={block}>{label}</LinkButton>
