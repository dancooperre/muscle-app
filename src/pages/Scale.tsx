import { useState } from 'react'
import { Navigate, useNavigate, useSearchParams } from 'react-router-dom'
import { Day } from '../components/QuickAdd'
import ScalePhoto, { type Boxes } from '../components/ScalePhoto'
import { Fold } from '../components/Simple'
import { Button, Card, LinkButton, Screen, inputCls } from '../components/ui'
import type { ScaleId, ScaleNumber } from '../data/scale'
import { numbersFor, readTyped, showNumber, typedUnit, typicalFor, weightOn } from '../lib/scale'
import { isMinor } from '../lib/shakes'
import { toast } from '../lib/toast'
import { okDay } from '../lib/typedmax'
import type { Profile } from '../lib/types'
import { readWeight, showWeight, weightUnit } from '../lib/units'
import { ymd } from '../lib/week'
import { isComplete, useStore } from '../store'

/** Type in what a smart scale shows. Every box is optional. */
export default function Scale() {
  const { profile: p } = useStore(), [params] = useSearchParams(), day = params.get('day') ?? '', plan = params.get('from') === 'plan'
  const [date, setDate] = useState(okDay(day) ? day : ymd(new Date()))
  if (!isComplete(p)) return <Navigate to="/quiz" replace />
  const list = numbersFor(p.age, !!useStore.getState().food.hideNumbers)
  return (
    <Screen title="Weight and more" subtitle="Fill in what you have. Only your weight is fine too." action={<LinkButton to={plan ? '/plan' : '/progress'} size="sm" icon="back">{plan ? 'Plan' : 'Progress'}</LinkButton>}>
      <Card tone="hero">
        <Day value={date} onChange={setDate} />
        {okDay(date) && <Form key={date} date={date} list={list} p={p} back={plan ? '/plan' : '/progress'} />}
      </Card>
      <Fold title="What do these numbers mean?" icon="info"><Card><Meaning list={list} p={p} /></Card></Fold>
      <Fold title="Good to know" icon="info"><Card>
        <ul className="list-disc space-y-2 pl-5 text-sm">
          <li>Home scales are good at weight, and only guess the rest. In tests they were often off by several pounds of fat. Look at the line over weeks, not at one day.</li>
          <li>Use the same scale at the same time, best in the morning before you eat or drink. Water, food and training change the numbers.</li>
          <li>Do not use the body fat reading of a scale with a pacemaker or another device in your body. If you are pregnant, skip it too. Your weight alone is fine.</li>
          <li>These numbers never change your plan. They are not medical advice.</li>
        </ul>
      </Card></Fold>
      <Fold title="Can my scale fill this in by itself?" icon="info"><Card><p className="text-sm">Not yet. iPhones do not let a website talk to a scale, and most scales only talk to their own app. But you can take a screenshot of your scale's app and we read the numbers from it, on your phone. You check them before you save.</p></Card></Fold>
    </Screen>
  )
}

function Meaning({ list, p }: { list: ScaleNumber[]; p: Profile }) {
  const { units, weights } = useStore(), kg = weightOn(weights, ymd(new Date())) ?? p.weightKg
  return (
    <>
      {isMinor(p) && <p className="mb-3 text-sm">Your body is still growing, so there is no number to aim for. If one worries you, talk to a parent or your doctor.</p>}
      <dl className="space-y-3 text-sm">{list.map((x) => { const t = typicalFor(x.id, p, units, kg); return <div key={x.id}><dt className="font-bold">{x.label}</dt><dd>{x.what}{t && <span className="mt-0.5 block text-muted">{t}</span>}</dd></div> })}</dl>
    </>
  )
}

function Form({ date, list, p, back }: { date: string; list: ScaleNumber[]; p: Profile; back: string }) {
  const { scale, weights, units, setScale, setWeight, scaleFlip } = useStore(), nav = useNavigate()
  const was = weights[date], saved = (x: ScaleNumber) => scale[x.id]?.[date]
  const shown = (x: ScaleNumber) => { const v = saved(x); return v === undefined ? '' : String(showNumber(x, v, units)) }
  const [kgText, setKg] = useState(was === undefined ? '' : String(showWeight(was, units)))
  const [text, setText] = useState<Partial<Record<ScaleId, string>>>(() => Object.fromEntries(list.map((x) => [x.id, shown(x)])))
  // a saved number is shown in its own unit, an empty box in the one they used the last time
  const [flip, setFlip] = useState<Partial<Record<ScaleId, boolean>>>(() => Object.fromEntries(list.map((x) => [x.id, saved(x) === undefined && !!scaleFlip[x.id]])))
  const [errors, setErrors] = useState<Record<string, string>>({})
  const used = (x: ScaleNumber) => Object.keys(scale[x.id] ?? {}).length > 0
  const [more, setMore] = useState(false)
  const rows = list.filter((x) => more || !x.rare || used(x) || text[x.id]), hidden = list.length - rows.length

  const save = () => {
    const bad: Record<string, string> = {}, out: Partial<Record<ScaleId, number | undefined>> = {}
    let kg = was
    if (kgText.trim() && kgText !== (was === undefined ? '' : String(showWeight(was, units)))) {
      const n = readWeight(Number(kgText.replace(',', '.')), units)
      if (!Number.isFinite(n) || n < 20 || n > 400) bad.weight = `Type a number in ${weightUnit(units)}.`; else kg = Math.round(n * 100) / 100
    }
    for (const x of list) {
      const t = (text[x.id] ?? '').trim()
      if (t === shown(x) && !flip[x.id]) continue // not touched, so the exact number stays
      if (!t) { out[x.id] = undefined; continue }
      const r = readTyped(x, t, units, !!flip[x.id], kg ?? weightOn(weights, date))
      if (r.ok) out[x.id] = r.v; else bad[x.id] = r.why
    }
    setErrors(bad)
    const first = Object.keys(bad)[0]
    if (first) return document.getElementById(`scale-${first}`)?.focus()
    if (kg !== undefined && kg !== was) setWeight(date, kg)
    const keep = Object.fromEntries(list.filter((x) => (text[x.id] ?? '').trim()).map((x) => [x.id, saved(x) !== undefined && !flip[x.id] ? !!scaleFlip[x.id] : !!flip[x.id]]))
    setScale(date, out, keep)
    toast('Your numbers are saved'); nav(back)
  }
  const fill = (b: Boxes) => {
    if (b.weight) setKg(b.weight)
    setText((t) => ({ ...t, ...b.text })); setFlip((f) => ({ ...f, ...b.flip })); setErrors({})
  }
  const box = (id: string, label: string, value: string, onChange: (v: string) => void, unit: string, turn?: () => void, hint?: string) => (
    <div key={id} className="min-w-0">
      <label htmlFor={`scale-${id}`} className="mb-1 block text-sm font-semibold">{label}</label>
      <div className="relative">
        <input id={`scale-${id}`} inputMode="decimal" autoComplete="off" value={value} placeholder={hint} aria-invalid={!!errors[id]} aria-describedby={`scale-${id}-msg`}
          onChange={(e) => { onChange(e.target.value.replace(/[^\d.,]/g, '').slice(0, 7)); setErrors(({ [id]: _gone, ...rest }) => rest) }} className={`${inputCls} ${unit ? 'pr-16' : ''} text-lg font-bold`} />
        {turn ? <button type="button" onClick={turn} aria-label={`${label} is in ${unit === '%' ? 'percent' : unit}. Change the unit`} className="absolute inset-y-0 right-1 flex min-w-14 items-center justify-center rounded-xl text-sm font-semibold text-accent">{unit} ⇄</button>
          : unit && <span aria-hidden className="pointer-events-none absolute inset-y-0 right-3 flex items-center text-sm text-muted">{unit}</span>}
      </div>
      <p id={`scale-${id}-msg`} role="alert" className="mt-1 text-sm text-danger empty:hidden">{errors[id]}</p>
    </div>
  )
  const lastKg = weightOn(weights, date) ?? p.weightKg
  const any = !!kgText.trim() || list.some((x) => (text[x.id] ?? '').trim() || saved(x) !== undefined)
  return (
    <form className="mt-4" onSubmit={(e) => { e.preventDefault(); save() }}>
      <ScalePhoto list={list} units={units} lastKg={lastKg} onRead={fill} />
      <div className="grid grid-cols-[repeat(auto-fit,minmax(min(100%,8.5rem),1fr))] gap-3">
        {box('weight', 'Weight', kgText, setKg, weightUnit(units), undefined, lastKg ? String(showWeight(lastKg, units)) : undefined)}
        {rows.map((x) => box(x.id, x.label, text[x.id] ?? '', (v) => setText((t) => ({ ...t, [x.id]: v })), typedUnit(x, units, !!flip[x.id]), x.both ? () => { setFlip((f) => ({ ...f, [x.id]: !f[x.id] })); setText((t) => ({ ...t, [x.id]: '' })) } : undefined))}
      </div>
      {hidden > 0 && <Button variant="ghost" size="sm" block className="mt-2" onClick={() => setMore(true)}>My scale shows more</Button>}
      <p className="mt-2 text-sm text-muted">Tap ⇄ when your scale shows the other unit.</p>
      <Button type="submit" block className="mt-3" disabled={!any}>Save</Button>
    </form>
  )
}
