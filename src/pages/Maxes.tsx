import { useState } from 'react'
import { useNavigate, useSearchParams } from 'react-router-dom'
import Icon from '../components/Icon'
import { Day } from '../components/QuickAdd'
import { Button, Card, Field, IconButton, Screen, SectionTitle, inputCls } from '../components/ui'
import type { Exercise } from '../data/exercises'
import { countText } from '../data/mainlifts'
import { loadableFor } from '../lib/loading'
import { rangeFor } from '../lib/program'
import { floorLoad } from '../lib/spot'
import { needsAdult, pctFor, startFromMax, type MaxEst } from '../lib/strength'
import { shortDate } from '../lib/timeset'
import { toast } from '../lib/toast'
import { MAX_LIFTS, TABLE, hasMax, nextEmpty, okDay, repsOnly } from '../lib/typedmax'
import { fmtMax, fmtWeight, readWeight, showWeight, weightUnit } from '../lib/units'
import type { Units } from '../lib/types'
import { ymd } from '../lib/week'
import { useStore } from '../store'

const maxText = (e: Exercise, m: MaxEst, units: Units) => (repsOnly(e) && m.kg === undefined ? `${m.reps} ${m.reps === 1 ? 'rep' : 'reps'}` : fmtMax(m.kg!, units))
const whose = (e: Exercise, m: MaxEst) => `${repsOnly(e) && m.kg === undefined ? 'Your best' : m.real ? 'Your max' : 'Our estimate'}, ${shortDate(m.at)}`

/** Every main lift with its max (Dan, December 23, 2026): see them, type in the ones you know, and put in a better one later. */
export default function Maxes() {
  const { maxes, units } = useStore()
  const [params] = useSearchParams(), go = useNavigate()
  // back to the page they came from. Opened from a link: to Workout, where the Maxes box is
  const back = () => { if ((window.history.state?.idx ?? 0) > 0) go(-1); else go('/workout') }
  const [open, setOpen] = useState<string | undefined>(() => MAX_LIFTS.find((e) => e.id === params.get('lift'))?.id)
  const have = MAX_LIFTS.filter((e) => hasMax(maxes[e.id])), none = MAX_LIFTS.filter((e) => !hasMax(maxes[e.id]))
  const saved = (e: Exercise, first: boolean) => {
    // someone filling in the list gets the next empty one. Someone with a better max is done.
    const next = first ? nextEmpty(useStore.getState().maxes, e.id) : undefined
    setOpen(next)
    if (next) requestAnimationFrame(() => document.getElementById(`max-${next}`)?.scrollIntoView({ block: 'center' }))
  }
  const list = (l: Exercise[]) => (
    <Card className="py-2!"><ul className="divide-y divide-line">{l.map((e) => {
      const m = maxes[e.id], on = open === e.id, has = hasMax(m)
      return (
        <li key={e.id} id={`max-${e.id}`}>
          <button className="flex min-h-16 w-full items-center gap-3 py-2 text-left" aria-expanded={on} onClick={() => setOpen(on ? undefined : e.id)}>
            <span className="min-w-0 flex-1"><span className="block font-semibold">{e.name}</span><span className="block text-sm text-muted">{has ? whose(e, m) : repsOnly(e) ? 'Type your most clean reps' : 'Type your max'}</span></span>
            {has ? <span className="shrink-0 text-xl font-extrabold tabular-nums">{maxText(e, m, units)}</span> : !on && <Icon name="plus" size={20} className="shrink-0 text-accent" />}
          </button>
          {on && <Lift key={e.id} ex={e} onSaved={() => saved(e, !has)} />}
        </li>
      )
    })}</ul></Card>
  )
  return (
    <Screen title="Maxes" subtitle="The heaviest weight you lifted once with clean form." action={<Button size="sm" variant="secondary" icon="back" onClick={back}>Back</Button>}>
      <p className="text-sm">{have.length ? 'Lifted more? Tap the lift and type your new max.' : 'Know some of your maxes? Tap a lift and type it in. Skip the ones you do not know.'}</p>
      {have.length > 0 && <section><SectionTitle>Your maxes</SectionTitle>{list(have)}</section>}
      {none.length > 0 && <section><SectionTitle>{have.length ? 'No max yet' : 'Main lifts'}</SectionTitle>{list(none)}</section>}
      <p className="text-sm text-muted">Only free-weight main lifts have a max. On machines, cables, bands and small exercises, use the most weight you can do for the reps.</p>
    </Screen>
  )
}

function Lift({ ex, onSaved }: { ex: Exercise; onSaved: () => void }) {
  const { units, profile, typedMax, maxes, addTyped, removeTyped } = useStore()
  const [date, setDate] = useState(ymd(new Date())), [text, setText] = useState(''), [msg, setMsg] = useState<string>()
  const id = ex.id, body = repsOnly(ex), low = rangeFor(ex)[0], m = maxes[id]
  const list = loadableFor(ex.equipment, { units, platesKg: profile.platesKg ?? [], dumbbellsKg: profile.dumbbellsKg ?? [], kettlebellsKg: profile.kettlebellsKg ?? [] })
  const typed = Number(text.trim().replace(',', '.')), old = body ? m?.reps : m?.kg
  const now = body ? typed : Math.round(readWeight(typed, units) * 100) / 100, less = text !== '' && old !== undefined && now > 0 && now < old - 0.3
  const mine = typedMax.filter((x) => x.exId === id).sort((a, b) => b.date.localeCompare(a.date)).slice(0, 10)
  const save = () => {
    if (!okDay(date)) return
    if (body ? !(Number.isInteger(typed) && typed >= 1 && typed <= 100) : !(Number.isFinite(now) && now > 0 && now <= 600)) return setMsg(body ? 'Type how many reps, like 8.' : `Type the weight in ${weightUnit(units)}, like ${showWeight(60, units)}.`)
    const target = !body && list.length ? { kg: startFromMax(now, true, profile.level ?? 'new', list), reps: low } : undefined
    addTyped({ exId: id, date, kg: body ? 0 : now, reps: body ? typed : 1, next: target })
    const used = target && useStore.getState().progress[id]?.kg === target.kg
    toast(used ? `Max saved. Your sets of ${low} are at ${fmtWeight(target.kg, units)}, about ${Math.round((target.kg / now) * 100)}% of it.` : `${ex.name} saved.`)
    onSaved()
  }
  return (
    <div className="space-y-4 pb-4">
      <form className="space-y-4" onSubmit={(e) => { e.preventDefault(); save() }}>
        <div>
          <Field label={body ? 'Most clean reps in one set' : `Weight for 1 rep in ${weightUnit(units)}${ex.equipment === 'dumbbells' ? ', one dumbbell' : ''}`}><input inputMode={body ? 'numeric' : 'decimal'} autoComplete="off" className={`${inputCls} text-xl font-bold`} value={text} onChange={(e) => { setText(e.target.value.replace(body ? /\D/g : /[^\d.,]/g, '').slice(0, 6)); setMsg(undefined) }} /></Field>
          {!body && <p className="mt-1 text-sm text-muted">{countText(ex, units)}</p>}
          {less && <p role="status" className="mt-1 text-sm">That is less than the {maxText(ex, m, units)} you have now. That is fine: the newest one sets your weights.</p>}
          {msg && <p role="alert" className="mt-1 text-sm text-danger">{msg}</p>}
        </div>
        <Day value={date} onChange={setDate} />
        <Button type="submit" block disabled={!okDay(date)}>{old === undefined ? 'Save' : 'Save new max'}</Button>
      </form>
      {!body && <p className="text-sm text-muted">Still have to try it? Warm up with lighter sets, stop when your form breaks{ex.equipment === 'barbell' && ex.spot !== 'none' ? ', and have a spotter or safety bars' : ''}{ex.power ? ', and let a missed bar fall in front of you' : ''}{needsAdult(profile.age ?? 0) ? ', with a trained adult next to you' : ''}.</p>}
      {!body && m?.kg !== undefined && (
        <div className="rounded-2xl bg-surface2 p-3">
          <p className="font-bold">What it means for your sets</p>
          <ul className="mt-1 divide-y divide-line text-sm">{TABLE.filter((r) => !ex.power || r <= rangeFor(ex)[1]).map((r) => <li key={r} className="flex justify-between gap-3 py-1 tabular-nums"><span>{r} {r === 1 ? 'rep' : 'reps'}, {Math.round(pctFor(r) * 100)}%</span><b>{fmtWeight(floorLoad(list, m.kg! * pctFor(r)), units)}</b></li>)}</ul>
          <p className="mt-2 text-sm text-muted">These are the most you could do. Your workouts start lower, at 70 to 75%, so you leave a few reps and can build up.</p>
        </div>
      )}
      {mine.length > 0 && <div><h3 className="font-bold">What you typed in</h3><ul className="mt-1 divide-y divide-line">{mine.map((x) => <li key={x.id} className="flex items-center gap-2 py-1"><span className="min-w-0 flex-1"><b className="tabular-nums">{x.kg > 0 ? `${fmtWeight(x.kg, units)}${x.reps > 1 ? ` × ${x.reps}` : ''}` : `${x.reps} reps`}</b> <span className="text-sm text-muted">{shortDate(x.date)}</span></span><IconButton icon="x" label={`Delete ${ex.name} on ${shortDate(x.date)}`} onClick={() => removeTyped(x.id)} /></li>)}</ul></div>}
    </div>
  )
}
