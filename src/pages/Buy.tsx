import { useState } from 'react'
import { BuyText } from '../components/BuyInfo'
import Icon from '../components/Icon'
import { Badge, Button, Card, LinkButton, Screen, SectionTitle, Why } from '../components/ui'
import { BUYABLE } from '../data/buying'
import { getExercise } from '../data/exercises'
import { GEAR_NAME, type GearId } from '../data/gear'
import { guideFor, helpsMost, opens, planLacks } from '../lib/buying'
import { gearOf } from '../lib/equipment'
import { lifts } from '../lib/plandraft'
import { isMinor } from '../lib/shakes'
import { toast } from '../lib/toast'
import { isComplete, useStore } from '../store'

/** These need their weights typed in before the app can plan with them. */
const WEIGHTS: Partial<Record<GearId, string>> = { dumbbells: 'dumbbells', barbell: 'plates', kettlebells: 'kettlebells' }

/** What to buy for a gym at home: what helps this person most, then everything. */
export default function Buy() {
  const { profile, customPlan, setGear } = useStore(), known = isComplete(profile), minor = known && isMinor(profile)
  const [open, setOpen] = useState<GearId>(), [added, setAdded] = useState<GearId>()
  const gear = known ? gearOf(profile) : [], top = known ? helpsMost(gear) : [], missing = known && customPlan ? planLacks(customPlan.days.flatMap((d) => lifts(d).map((x) => x.exId)), gear) : []
  const list = BUYABLE.filter((g) => guideFor(g, minor)), rest = list.filter((g) => !top.includes(g))
  const add = (g: GearId) => { setGear({ gear: [...gear, g] }); setOpen(undefined); setAdded(g); toast(`${GEAR_NAME[g]} added to your equipment`) }
  const row = (g: GearId) => {
    const on = open === g, have = gear.includes(g), n = known ? opens(g, gear) : 0
    return (
      <li key={g}>
        <button type="button" aria-expanded={on} onClick={() => setOpen(on ? undefined : g)} className="flex min-h-14 w-full items-center gap-3 p-3 text-left">
          <span className="min-w-0 flex-1"><span className="block font-semibold">{GEAR_NAME[g]}</span>{!have && n > 0 && <span className="block text-sm text-muted">Opens {n} more {n === 1 ? 'exercise' : 'exercises'}</span>}</span>
          {have && <Badge>You have it</Badge>}<Icon name={on ? 'up' : 'down'} size={18} className="shrink-0 text-muted" />
        </button>
        {on && <div className="rise px-3 pb-3"><BuyText gear={g} />{known && !have && <Button block variant="secondary" size="sm" className="mt-3" onClick={() => add(g)}>I have this now</Button>}</div>}
      </li>
    )
  }
  const LIST = 'divide-y divide-line rounded-2xl border border-line bg-surface'
  return (
    <Screen title="What to buy" subtitle="For training at home" action={<LinkButton to="/quiz?edit=equipment" size="sm">My equipment</LinkButton>}>
      <Card><p>You do not have to buy anything. Your plan always works with what you have.</p></Card>
      {added && WEIGHTS[added] && <Card tone="hero"><p className="font-semibold">Which weights came with it?</p><p className="mt-1 text-sm">Tell us, and your workouts use them.</p><LinkButton to={`/quiz?edit=${WEIGHTS[added]}`} variant="primary" size="sm" className="mt-3">Add my weights</LinkButton></Card>}
      {missing.length > 0 && <Card><h2 className="text-lg font-bold">Your own plan needs these</h2>
        <ul className="mt-2 space-y-2 text-sm">{missing.map((m) => <li key={m.gear}><b>{GEAR_NAME[m.gear]}</b> for {m.exIds.slice(0, 3).map((x) => getExercise(x).name).join(', ')}{m.exIds.length > 3 ? ` and ${m.exIds.length - 3} more` : ''}</li>)}</ul></Card>}
      {top.length > 0 && <section><SectionTitle>These help you most</SectionTitle><ul className={LIST} aria-label="These help you most">{top.map(row)}</ul>
        <Why>We count how many more exercises your plan could use with it, and put cheaper things first.</Why></section>}
      <section><SectionTitle>{top.length ? 'Everything else' : 'Everything'}</SectionTitle><ul className={LIST} aria-label="Everything else">{rest.map(row)}</ul></section>
      <Card><h2 className="font-bold">Buying used?</h2><p className="mt-1 text-sm">Weights and simple benches last for years, so used ones save a lot. Look for cracks, bent bars and torn cables. Try machines before you pay.</p>
        <p className="mt-2 text-sm">Look the model up on <a className="underline" href="https://www.cpsc.gov/Recalls" target="_blank" rel="noreferrer">cpsc.gov</a>, the US list of recalled products.</p></Card>
    </Screen>
  )
}
