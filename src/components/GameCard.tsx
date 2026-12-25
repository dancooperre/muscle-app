import { gameFood, gameOffer, gamesAhead, mineKey, moveKey, notMineKey } from '../lib/gamedays'
import { timeText } from '../lib/freetime'
import { toast } from '../lib/toast'
import type { Profile } from '../lib/types'
import { addDays, parseYmd, ymd } from '../lib/week'
import { useStore } from '../store'
import { Button, Card, Why } from './ui'

const NAMES = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday']

/** A game in their calendar: is it theirs, should a workout make room, and what to eat. One question at a time. */
export default function GameCard({ p, today }: { p: Profile; today: string }) {
  const s = useStore(), games = gamesAhead(s, today), tomorrow = ymd(addDays(parseYmd(today), 1))
  const day = (d: string) => (d === today ? 'today' : d === tomorrow ? 'tomorrow' : NAMES[parseYmd(d).getDay()]), on = (d: string) => (d === today || d === tomorrow ? day(d) : `on ${day(d)}`)
  const answer = (key: string) => s.setPlanner((x) => ({ asked: { ...x.asked, [key]: today } }))
  for (const g of games) {
    const when = `${g.date === today ? 'Today' : g.date === tomorrow ? 'Tomorrow' : NAMES[parseYmd(g.date).getDay()]}${g.start ? `, ${timeText(g.start)}` : ''}`
    if (!g.mine) return (
      <Card>
        <p className="text-xs font-semibold uppercase tracking-widest text-muted">{when}</p>
        <h2 className="mt-1 break-words font-bold">Are you playing in “{g.title}”?</h2>
        <div className="mt-3 grid grid-cols-2 gap-2"><Button size="sm" onClick={() => answer(mineKey(g.title))}>Yes, I play</Button><Button size="sm" variant="secondary" onClick={() => answer(notMineKey(g.title))}>No</Button></div>
        <Why>It is in your calendar and looks like a game. If you play, we help you plan workouts and food around it. This stays on your phone.</Why>
      </Card>
    )
    const offer = gameOffer(s, p, g, today, games), soon = g.date <= tomorrow
    if (!offer && !soon) continue
    const name = (d: { label?: string; focus: string }) => d.label ?? `${d.focus} workout`
    return (
      <Card tone="hero">
        <p className="text-xs font-semibold uppercase tracking-widest text-muted">{when}</p>
        <h2 className="mt-1 break-words font-bold">{g.title}</h2>
        {offer && offer.moves.length > 0 && <>
          <p className="mt-1 text-sm">Go in with fresh legs? {offer.moves.map((m, i) => `${name(offer.days[i])} would move from ${day(m.from)} to ${day(m.to)}.`).join(' ')}</p>
          <div className="mt-3 grid grid-cols-2 gap-2">
            <Button size="sm" onClick={() => { s.moveWorkouts(offer.moves); answer(moveKey(g.date)); toast('Your week is changed.') }}>Yes, move it</Button>
            <Button size="sm" variant="secondary" onClick={() => answer(moveKey(g.date))}>Keep my plan</Button>
          </div>
        </>}
        {offer && !offer.moves.length && <>
          <p className="mt-1 text-sm">{name(offer.stuck[0])} is planned {on(offer.stuck[0].date)}, and no other day this week fits. Keep it light, or skip it. That is fine.</p>
          <Button size="sm" variant="secondary" className="mt-3" onClick={() => answer(moveKey(g.date))}>Got it</Button>
        </>}
        {soon && <ul className="mt-3 list-disc space-y-1 pl-5 text-sm">{gameFood(p, g, today).map((x) => <li key={x}>{x}</li>)}</ul>}
        <Why>Heavy lifting can leave your legs tired for a day or two, so we keep it away from the game and the day before. Your calories stay the same: these are only tips for when to eat.</Why>
      </Card>
    )
  }
  return null
}
