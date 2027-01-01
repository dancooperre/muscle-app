import { useState } from 'react'
import { useStore } from '../store'
import { capText, needsParent, teenPowderOn } from '../lib/shakes'
import { safeFor, safeLines } from '../lib/allergens'
import type { Profile } from '../lib/types'
import { toast } from '../lib/toast'
import { Button, Card, Chip, Why } from './ui'

const CHOOSE = [
  'Plain whey, milk or pea protein, up to 25 g of protein a scoop.',
  'An NSF Certified for Sport or Informed Sport seal, so an outside lab has tested it.',
  'No mass gainer, no pre-workout, and nothing with creatine, caffeine or herbal extras.',
]
const TWO = 'mt-3 grid grid-cols-[repeat(auto-fit,minmax(min(100%,8rem),1fr))] gap-2'
const Check = ({ on, onChange, children }: { on: boolean; onChange: (v: boolean) => void; children: string }) => (
  <label className="flex min-h-11 items-start gap-3 py-2 text-sm"><input type="checkbox" className="size-6 shrink-0 accent-[var(--color-accent)]" checked={on} onChange={(e) => onChange(e.target.checked)} /><span>{children}</span></label>
)

/** The health note, what to buy and why. Under 18 it is always there when they answer or change their answer. */
function Facts({ p }: { p: Profile }) {
  const safe = safeLines(CHOOSE, p), lines = safe.length < CHOOSE.length ? ['A plain powder without the foods you leave out. Read the whole label.', ...safe] : safe
  return (
    <>
      <p className="mt-3 text-sm font-semibold">What to look for</p>
      <ul className="mt-1 space-y-1 text-sm">{lines.map((t) => <li key={t} className="flex gap-2"><span aria-hidden className="text-accent">•</span>{t}</li>)}</ul>
      <Why>Powders are not checked before they are sold, and some hold things the label does not list. That is why a tested one matters. Creatine and other supplements stay 18 and older in this app.</Why>
    </>
  )
}
const Doctor = () => <><p className="mt-3 text-sm font-semibold">See a doctor first if you have</p><p className="mt-1 text-sm">kidney disease, a milk allergy, or an eating disorder, now or in the past.</p></>

/** Under 14: a health note and a parent's OK come before a yes. */
function ParentStep({ p, onYes, onClose }: { p: Profile; onYes: () => void; onClose: () => void }) {
  const [well, setWell] = useState(false)
  const [parent, setParent] = useState(false)
  return (
    <Card>
      <h2 className="font-bold">Food comes first</h2>
      <p className="mt-1 text-sm">{safeFor('Milk, Greek yogurt, eggs', p) ? 'Milk, Greek yogurt, eggs and chicken do' : 'Normal food does'} the same job, and you do not need a powder to build muscle. If you already use one: {capText(p)[0].toLowerCase() + capText(p).slice(1)}</p>
      <Doctor />
      <div className="mt-2 divide-y divide-line">
        <Check on={well} onChange={setWell}>None of these is true for me, or my doctor said it is OK.</Check>
        <Check on={parent} onChange={setParent}>My parent or guardian says it is OK.</Check>
      </div>
      <div className={TWO}><Button size="sm" disabled={!well || !parent} onClick={onYes}>Turn it on</Button><Button size="sm" variant="secondary" onClick={onClose}>Not now</Button></div>
      <Facts p={p} />
    </Card>
  )
}

/** Saves their answer. Under 14 a yes goes through the parent step first, each time it is turned on. */
function useAnswer(p: Profile) {
  const setAnswer = useStore((s) => s.setAnswer)
  const [open, setOpen] = useState(false)
  const save = (v: boolean) => { setAnswer('teenPowder', v); setOpen(false); toast(v ? 'Saved: you use protein powder.' : 'Saved: no protein powder.') }
  return { save, yes: () => (needsParent(p) && !teenPowderOn(p) ? setOpen(true) : save(true)), step: open && <ParentStep p={p} onYes={() => save(true)} onClose={() => setOpen(false)} /> }
}

/** Under 18, on the Eat tab: asked once, and gone after a yes or a no (Dan, December 30, 2026). Settings changes the answer. */
export function PowderAsk({ p }: { p: Profile }) {
  const { save, yes, step } = useAnswer(p)
  if (p.teenPowder !== undefined) return null
  return step || (
    <Card>
      <h2 className="font-bold">Do you use protein powder?</h2>
      <p className="mt-1 text-sm text-muted">You do not need it to build muscle. {capText(p)} You can change your answer any time in Settings.</p>
      <Doctor />
      <div className={TWO}><Button size="sm" variant="secondary" onClick={yes}>Yes</Button><Button size="sm" variant="secondary" onClick={() => save(false)}>No</Button></div>
    </Card>
  )
}

/** Under 18, in Settings: start, stop and start again whenever it changes. */
export function PowderSetting({ p }: { p: Profile }) {
  const { save, yes, step } = useAnswer(p)
  return step || (
    <Card help="powder">
      <h2 className="font-bold">Protein powder</h2>
      <div className="mt-2 flex flex-wrap gap-2" role="group" aria-label="Protein powder">
        <Chip on={teenPowderOn(p)} onClick={yes}>I use it</Chip>
        <Chip on={p.teenPowder === false} onClick={() => save(false)}>I do not use it</Chip>
      </div>
      <p className="mt-2 text-sm text-muted">Change it whenever that changes. It counts toward your protein goal and does not raise it. {capText(p)}</p>
      <Doctor />
      <Facts p={p} />
    </Card>
  )
}
