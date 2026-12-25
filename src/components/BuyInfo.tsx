import { useState } from 'react'
import { BUY_SOURCES, type BuySource } from '../data/buying'
import { GEAR_NAME, type GearId } from '../data/gear'
import { COST, atHome, guideFor, inUnits, nameOfGear } from '../lib/buying'
import { isMinor } from '../lib/shakes'
import { isComplete, useStore } from '../store'
import Icon from './Icon'

const by = (s: BuySource) => BUY_SOURCES[s].name.split(':')[0]
/** What to look for, the best kind, a cheaper kind and what to leave in the store. No shop links. */
export function BuyText({ gear }: { gear: GearId }) {
  const { profile, units } = useStore(), minor = isComplete(profile) && isMinor(profile), g = guideFor(gear, minor), t = (x: string) => inUnits(x, units)
  if (!g) {
    const home = atHome(gear).filter((x) => guideFor(x, minor))
    return <div className="space-y-2 text-sm"><p>{home.length ? `This is best used at a gym. At home, ${home.map(nameOfGear).join(' or ')} can train the same.` : 'We have no advice on this one yet.'}</p>
      {home.map((x) => <BuyInfo key={x} gear={x} />)}</div>
  }
  return (
    <div className="space-y-3 text-sm">
      <p className="text-muted">{COST[g.cost]}</p>
      <div><h4 className="font-semibold">What to look for</h4><ul className="mt-1 list-disc space-y-1 pl-5">{g.look.map((x) => <li key={x}>{t(x)}</li>)}</ul></div>
      <div><h4 className="font-semibold">Best for most people</h4><p className="mt-1">{t(g.best)}</p></div>
      <div><h4 className="font-semibold">Cheaper, and still good</h4><p className="mt-1">{t(g.cheaper)}</p></div>
      <div><h4 className="font-semibold">Leave it in the store</h4><p className="mt-1"><b>{t(g.avoid)}.</b> {t(g.avoidWhy)}</p></div>
      {minor && <p>Ask a parent before you buy something.</p>}
      <p className="text-muted">Read more: {g.sources.filter((s, i, l) => l.findIndex((x) => by(x) === by(s)) === i).map((s, i) => <span key={s}>{i ? ', ' : ''}<a className="underline" href={BUY_SOURCES[s].url} target="_blank" rel="noreferrer">{by(s)}</a></span>)}. We earn nothing from any of this.</p>
    </div>
  )
}
/** The same, folded away under one line. */
export default function BuyInfo({ gear, label }: { gear: GearId; label?: string }) {
  const [open, setOpen] = useState(false)
  return (
    <div>
      <button type="button" onClick={() => setOpen(!open)} aria-expanded={open} className="inline-flex min-h-11 items-center gap-1.5 text-left text-sm font-medium text-accent">
        <Icon name="info" size={16} className="shrink-0" />{label ?? `${GEAR_NAME[gear]}: what to buy`}<Icon name={open ? 'up' : 'down'} size={14} className="shrink-0" />
      </button>
      {open && <div className="rise mb-1 rounded-2xl bg-surface2 p-3"><BuyText gear={gear} /></div>}
    </div>
  )
}
