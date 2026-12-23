import { useState } from 'react'
import { useStore } from '../store'
import { capText, needsParent, teenPowderOn } from '../lib/shakes'
import { safeFor, safeLines } from '../lib/allergens'
import type { Profile } from '../lib/types'
import { Button, Card, Why } from './ui'

const CHOOSE = [
  'Plain whey, milk or pea protein, up to 25 g of protein a scoop.',
  'An NSF Certified for Sport or Informed Sport seal, so an outside lab has tested it.',
  'No mass gainer, no pre-workout, and nothing with creatine, caffeine or herbal extras.',
]
const Check = ({ on, onChange, children }: { on: boolean; onChange: (v: boolean) => void; children: string }) => (
  <label className="flex min-h-11 items-start gap-3 py-2 text-sm"><input type="checkbox" className="size-6 shrink-0 accent-[var(--color-accent)]" checked={on} onChange={(e) => onChange(e.target.checked)} /><span>{children}</span></label>
)

/** Under 18: food first, a limit of scoops a day, never advertised. Only under 14 a parent has to say it is OK. */
export default function TeenPowder({ p }: { p: Profile }) {
  const setAnswer = useStore((s) => s.setAnswer)
  const [open, setOpen] = useState(false)
  const [well, setWell] = useState(false)
  const [parent, setParent] = useState(false)
  const on = teenPowderOn(p), young = needsParent(p)
  const doctor = <><p className="mt-3 text-sm font-semibold">See a doctor first if you have</p><p className="mt-1 text-sm">kidney disease, a milk allergy, or an eating disorder, now or in the past.</p></>
  const why = <Why>Powders are not checked before they are sold, and some hold things the label does not list. That is why a tested one matters. Creatine and other supplements stay 18 and older in this app.</Why>
  const list = <ul className="mt-1 space-y-1 text-sm">{[...safeLines(CHOOSE, p).length < CHOOSE.length ? ['A plain powder without the foods you are allergic to. Read the whole label.'] : [], ...safeLines(CHOOSE, p)].map((t) => <li key={t} className="flex gap-2"><span aria-hidden className="text-accent">•</span>{t}</li>)}</ul>
  if (on) return (
    <Card>
      <h2 className="font-bold">Protein powder: {young ? 'one scoop' : 'up to 2 scoops'} a day</h2>
      <p className="mt-1 text-sm text-muted">It counts toward your protein goal and does not raise it. {capText(p)}</p>
      {doctor}
      <p className="mt-3 text-sm font-semibold">What to look for</p>
      {list}
      <Button size="sm" variant="secondary" className="mt-3" onClick={() => { setAnswer('teenPowder', false); setOpen(false); setWell(false); setParent(false) }}>{young ? 'Turn it off' : 'I do not use it'}</Button>
      {why}
    </Card>
  )
  if (!open) return <Button variant="ghost" size="sm" {...(young ? { 'aria-expanded': false } : {})} onClick={() => (young ? setOpen(true) : setAnswer('teenPowder', true))}>I use protein powder</Button>
  return (
    <Card>
      <h2 className="font-bold">Food comes first</h2>
      <p className="mt-1 text-sm">{safeFor('Milk, Greek yogurt, eggs', p) ? 'Milk, Greek yogurt, eggs and chicken do' : 'Normal food does'} the same job, and you do not need a powder to build muscle. If you already use one: {capText(p)[0].toLowerCase() + capText(p).slice(1)}</p>
      {doctor}
      <div className="mt-2 divide-y divide-line">
        <Check on={well} onChange={setWell}>None of these is true for me, or my doctor said it is OK.</Check>
        <Check on={parent} onChange={setParent}>My parent or guardian says it is OK.</Check>
      </div>
      <p className="mt-3 text-sm font-semibold">What to look for</p>
      {list}
      <div className="mt-3 grid grid-cols-[repeat(auto-fit,minmax(min(100%,8rem),1fr))] gap-2"><Button size="sm" disabled={!well || !parent} onClick={() => setAnswer('teenPowder', true)}>Turn it on</Button><Button size="sm" variant="secondary" onClick={() => setOpen(false)}>Not now</Button></div>
      {why}
    </Card>
  )
}
