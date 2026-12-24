import { useState } from 'react'
import { askDefault, notDefault, pickToday, setMain, shakeOf } from '../lib/defaultshake'
import { orderShakes, totals } from '../lib/shakes'
import { toast } from '../lib/toast'
import type { Profile } from '../lib/types'
import { useStore } from '../store'
import Icon from './Icon'
import { Badge, Button, Card } from './ui'

/** They keep drinking the same shake: "Do you want this as your default shake?" (Dan, December 24, 2026). */
export function DefaultAsk({ date }: { date: string }) {
  const { food, setFood } = useStore(), x = askDefault(food, date)
  if (!x) return null
  return (
    <Card tone="hero" help="default-shake">
      <h2 className="font-bold">Do you want {x.name} as your default shake?</h2>
      <p className="mt-1 text-sm text-muted">You had it on {x.days} days this week. Every new day would start with it, and you can still pick another one any day.</p>
      <div className="mt-3 flex flex-wrap gap-2"><Button size="sm" onClick={() => { setFood((f) => setMain(f, x.id)); toast(`${x.name} is your default shake.`) }}>Yes, make it my default</Button><Button size="sm" variant="secondary" onClick={() => setFood((f) => notDefault(f, x.id, date))}>No thanks</Button></div>
    </Card>
  )
}

/** Every shake they can have, to pick the one for today. */
export function PickShake({ p, date, now, best, hide }: { p: Profile; date: string; /** today's shake */ now: string; best: string; hide: boolean }) {
  const { food, setFood } = useStore(), [open, setOpen] = useState(false)
  const list = [...food.favs.map((x) => x.id), ...orderShakes(p, best).map((x) => x.id)].flatMap((id) => shakeOf(food, id, p) ?? [])
  return (
    <>
      <Button block variant="secondary" icon="swap" aria-expanded={open} onClick={() => setOpen(!open)}>Pick a different shake today</Button>
      {open && (
        <ul aria-label="Shakes for today" className="rise divide-y divide-line">{list.map((x) => { const t = totals(x.amounts); return (
          <li key={x.id}><button aria-pressed={x.id === now} className="flex min-h-14 w-full items-center gap-2 py-2 text-left" onClick={() => { setFood((f) => pickToday(f, x.id, p, date)); setOpen(false); toast(`Today's shake is ${x.name}.`) }}>
            <span className="min-w-0 flex-1"><span className="block font-semibold">{x.name}</span>{!hide && <span className="block text-sm text-muted">{Math.round(t.kcal).toLocaleString()} kcal, {Math.round(t.protein)} g protein</span>}</span>
            {x.id === food.main ? <Badge tone="accent">Your default</Badge> : x.id === best && <Badge>Best for you</Badge>}{x.id === now && <Icon name="check" size={18} className="text-accent" />}
          </button></li>
        ) })}</ul>
      )}
    </>
  )
}
