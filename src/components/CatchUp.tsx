import { missedFood, missedWorkout } from '../lib/planner'
import type { Profile } from '../lib/types'
import { useStore } from '../store'
import { Button, Card, Why } from './ui'

/** What was missed, and an updated plan they accept in one tap. Nothing changes by itself. */
export default function CatchUp({ p, today }: { p: Profile; today: string }) {
  const s = useStore()
  const w = missedWorkout(s, p, today), f = missedFood(s, p, today)
  if (!w && !f) return null
  const hide = !!s.food.hideNumbers, long = f && (f.days === 1 ? 'today' : `a day for ${f.days} days`)
  const close = (yes: boolean) => {
    if (w) { if (yes) s.moveWorkouts(w.moves); s.setPlanner((x) => ({ asked: { ...x.asked, [w.key]: today } })) }
    if (f) s.setFood((x) => (yes ? { ...x, extra: { from: today, days: f.days, kcal: f.kcal } } : { ...x, seen: { ...x.seen, spread: today } }))
  }
  return (
    <Card tone="hero">
      <h2 className="font-bold">{w ? w.title : 'Yesterday was a bit low'}</h2>
      {w && <p className="mt-1 text-sm">{w.text}</p>}
      {f && <p className="mt-1 text-sm">{f.unticked ? 'No meals were ticked yesterday. If you ate less than planned, we ' : w ? 'You also ate less than planned yesterday. We ' : 'You ate less than planned. We '}{hide ? `can make your meals a little bigger ${f.days === 1 ? 'today' : 'for a few days'}.` : `can add ${f.kcal} kcal ${long}.`}</p>}
      <div className="mt-3 grid grid-cols-2 gap-2"><Button size="sm" onClick={() => close(true)}>Update my plan</Button><Button size="sm" variant="secondary" onClick={() => close(false)}>Leave it</Button></div>
      <Why>{w ? `${w.why} ` : ''}{f ? `The extra food goes into your meals, or you can make your shake bigger with "Fill my gap". ${hide ? 'We only add a little' : 'We never add more than 250 kcal a day'}, so it stays easy to eat.` : ''}</Why>
    </Card>
  )
}
