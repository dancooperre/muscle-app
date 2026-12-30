import { behindOf } from '../lib/results'
import { extrasFor, foodFor, preWeek, type Phase } from '../lib/season'
import { isMinor } from '../lib/shakes'
import type { Profile } from '../lib/types'
import { ymd } from '../lib/week'
import { useStore } from '../store'
import Icon from './Icon'
import { Card, SectionTitle, Why } from './ui'

/** Running, sprints and jumps next to the lifting, and how to eat in this part of the year. */
export default function SeasonExtras({ p, phase }: { p: Profile; phase: Phase }) {
  return (<>
    <div><SectionTitle>Next to your lifting</SectionTitle><Card className="py-1!"><ExtraList p={p} phase={phase} /></Card></div>
    <div><SectionTitle>How to eat now</SectionTitle><Card><FoodList p={p} phase={phase} /></Card></div>
  </>)
}
export function ExtraList({ p, phase }: { p: Profile; phase: Phase }) {
  const { units, results } = useStore()
  return (
    <ul className="divide-y divide-line">
      {extrasFor(p, phase, { units, week: preWeek(p.sport, ymd(new Date())), behind: behindOf(p, results) }).map((x) => <li key={x.id} className="py-3"><p className="flex flex-wrap items-baseline justify-between gap-x-3"><span className="font-bold">{x.title}</span><span className="text-sm font-semibold text-accent">{x.times}</span></p><p className="mt-1 text-sm text-muted">{x.how}</p>{x.drill && <p className="mt-1.5 border-l-2 border-accent pl-3 text-sm"><span className="font-semibold text-accent">Like your sport:</span> <b>{x.drill.name}.</b> {x.drill.how}</p>}{x.why && <Why>{x.why}</Why>}</li>)}
    </ul>
  )
}
export function FoodList({ p, phase }: { p: Profile; phase: Phase }) {
  const hide = useStore((s) => s.food.hideNumbers)
  return <ul className="space-y-2 text-sm">{foodFor(p, phase, isMinor(p) || !!hide).map((t) => <li key={t} className="flex gap-2"><Icon name="check" size={16} className="mt-0.5 shrink-0 text-accent" /><span>{t}</span></li>)}</ul>
}
