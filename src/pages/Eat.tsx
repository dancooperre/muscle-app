import { useState } from 'react'
import { Navigate } from 'react-router-dom'
import Icon from '../components/Icon'
import { Badge, Button, Card, LinkButton, ProgressBar, Screen, SectionTitle, Why, cx } from '../components/ui'
import { GAIN_MEALS, LEAN_MEALS, SMALL_APPETITE_TIPS } from '../data/meals'
import { addEntry, removeEntry, shakeEntry, toggleMeal } from '../lib/food'
import { greet } from '../lib/name'
import { dislikesAny } from '../lib/shakes'
import type { Profile } from '../lib/types'
import { useEat } from '../lib/useEat'
import { isComplete, useStore } from '../store'

export default function Eat() {
  const profile = useStore((s) => s.profile)
  return isComplete(profile) ? <EatToday p={profile} /> : <Navigate to="/quiz" replace />
}

function EatToday({ p }: { p: Profile }) {
  const { food, setFood } = useStore()
  const { date, target, pick, shake, day, had, meals, gap, minor, hide } = useEat(p)
  const [allIdeas, setAllIdeas] = useState(false)
  const cut = p.goal === 'cut' && !minor
  const ideas = (cut ? LEAN_MEALS : GAIN_MEALS).filter((m) => !(p.dairyFree && m.dairy) && !dislikesAny(p.dislikes, m.words)).sort((a, b) => (p.budget === 'low' ? Number(a.cost !== 'low') - Number(b.cost !== 'low') : 0))
  const shakes = day.log.filter((x) => x.kind === 'shake')
  const others = day.log.filter((x) => x.kind !== 'shake')
  const drink = () => setFood((f) => addEntry(f, date, shakeEntry(shake.name, shake.amounts)))
  const left = food.shopping.filter((x) => !x.done).length
  return (
    <Screen title="Eat" kicker={greet(p.name)}>
      <Card tone="hero">
        <h2 className="font-bold">Today</h2>
        {hide ? <p className="mt-1 text-sm text-muted">Eat {meals.length} good meals{cut ? '' : ' and your shake'}. Tick them off as you go.</p> : (
          <div className="mt-3 space-y-3">
            <Bar label="Calories" value={had.kcal} max={target.kcal} unit="kcal" />
            <Bar label="Protein" value={had.protein} max={target.protein} unit="g" />
          </div>
        )}
        {!hide && <Why>The same targets as on your Plan tab. Ticking a meal adds its share of the day, so you never have to weigh or log food. Going a little over is fine.</Why>}
      </Card>

      <div>
        <SectionTitle>Meals</SectionTitle>
        <Card className="py-2!">
          <ul className="divide-y divide-line">
            {meals.map((m) => {
              const on = !!day.meals[m.id]
              return <li key={m.id}><Tick on={on} title={m.name} note={hide ? undefined : `about ${(on ? day.meals[m.id].kcal : m.kcal).toLocaleString()} kcal, ${on ? day.meals[m.id].protein : m.protein} g protein`} onClick={() => setFood((f) => toggleMeal(f, date, m))} /></li>
            })}
            <li><Tick on={shakes.length > 0} title={`Shake: ${shakes[0]?.name ?? shake.name}`} note={hide ? undefined : `${(shakes[0]?.kcal ?? Math.round(shake.totals.kcal)).toLocaleString()} kcal, ${shakes[0]?.protein ?? Math.round(shake.totals.protein)} g protein`}
              onClick={() => (shakes.length ? setFood((f) => removeEntry(f, date, shakes[0].id)) : drink())} /></li>
            {[...shakes.slice(1), ...others].map((x) => (
              <li key={x.id} className="flex items-center gap-3 py-2">
                <p className="min-w-0 flex-1 font-semibold">{x.name}{!hide && <span className="block text-sm font-normal text-muted">{x.kcal.toLocaleString()} kcal, {x.protein} g protein</span>}</p>
                <button aria-label={`Remove ${x.name}`} className="flex size-11 items-center justify-center text-muted" onClick={() => setFood((f) => removeEntry(f, date, x.id))}><Icon name="x" size={18} /></button>
              </li>
            ))}
          </ul>
        </Card>
      </div>

      <Card>
        <div className="flex items-start justify-between gap-2"><h2 className="font-bold">Your shake: {shake.name}</h2>{shake.from === pick.id && <Badge tone="accent">Best for you</Badge>}</div>
        {!hide && <p className="mt-1 text-sm text-muted">{Math.round(shake.totals.kcal).toLocaleString()} kcal, {Math.round(shake.totals.protein)} g protein</p>}
        {shake.changed.length > 0 && <p className="mt-1 text-sm">{shake.changed.join('. ')}.</p>}
        <div className="mt-3 grid gap-2">
          <LinkButton to="/shake" variant="primary" block>Open the shake builder</LinkButton>
          {!hide && gap >= 100 && <LinkButton to="/shake?fill=1" block>Fill my gap: {gap.toLocaleString()} kcal left</LinkButton>}
          <LinkButton to="/shopping" block icon="list">Shopping list{left ? ` (${left})` : ''}</LinkButton>
        </div>
        <Why>{pick.why}</Why>
      </Card>

      {p.appetite === 'small' && !cut && (
        <Card><h2 className="font-bold">When you get full fast</h2><ul className="mt-2 space-y-2 text-sm">{SMALL_APPETITE_TIPS.map((t) => <li key={t} className="flex gap-2"><span aria-hidden className="text-accent">•</span>{t}</li>)}</ul></Card>
      )}

      {ideas.length > 0 && (
        <div>
          <SectionTitle>{cut ? 'Filling, high-protein meals' : 'Cheap meals with lots of energy'}</SectionTitle>
          <Card className="py-2!">
            <ul className="divide-y divide-line">
              {ideas.slice(0, allIdeas ? 20 : 3).map((m) => <li key={m.id} className="py-3"><p className="font-semibold">{m.name}</p><p className="mt-0.5 text-sm text-muted">{m.how}</p>{!hide && <p className="mt-1 text-sm">About {m.kcal} kcal, {m.protein} g protein</p>}</li>)}
            </ul>
            {ideas.length > 3 && <Button variant="ghost" block size="sm" aria-expanded={allIdeas} onClick={() => setAllIdeas(!allIdeas)}>{allIdeas ? 'Show fewer' : `Show all ${ideas.length}`}</Button>}
          </Card>
        </div>
      )}
    </Screen>
  )
}

function Bar({ label, value, max, unit }: { label: string; value: number; max: number; unit: string }) {
  return <div><p className="mb-1 flex justify-between text-sm"><span className="font-semibold">{label}</span><span className="tabular-nums text-muted">{Math.round(value).toLocaleString()} of {max.toLocaleString()} {unit}</span></p><ProgressBar value={Math.min(max, Math.round(value))} max={max} label={label} /></div>
}
function Tick({ on, title, note, onClick }: { on: boolean; title: string; note?: string; onClick: () => void }) {
  return (
    <button role="checkbox" aria-checked={on} onClick={onClick} className="flex min-h-14 w-full items-center gap-3 py-2 text-left">
      <span className={cx('flex size-8 shrink-0 items-center justify-center rounded-xl border-2', on ? 'border-accent bg-accent text-accent-ink' : 'border-line bg-surface2')}>{on && <Icon name="check" size={18} />}</span>
      <span className="min-w-0"><span className="block font-semibold">{title}</span>{note && <span className="block text-sm text-muted">{note}</span>}</span>
    </button>
  )
}
