import { Link } from 'react-router-dom'
import { PHASE, phaseOf, plusDays, seasonDue, switchSeason, type Season } from '../lib/season'
import { positionOf, sportText, type SportPick } from '../lib/sportplan'
import { toast } from '../lib/toast'
import { ymd } from '../lib/week'
import { useStore } from '../store'
import { Button, Card, Segmented } from './ui'

/** The day they gave has come. Nothing switches until they say yes. */
export function SeasonAsk({ pick, today }: { pick: SportPick; today: string }) {
  const setAnswer = useStore((s) => s.setAnswer), off = pick.season === 'off', to = off ? 'in' as const : 'off' as const
  return (
    <Card tone="hero">
      <h2 className="font-bold">{off ? 'Has your season started?' : 'Is your season over?'}</h2>
      <p className="mt-1 text-sm">{PHASE[to].aim} Your workout days stay the same.</p>
      <div className="mt-3 flex flex-wrap gap-2">
        <Button size="sm" onClick={() => { setAnswer('sport', { ...pick, season: to, turn: undefined }); toast(`${PHASE[to].label}. Your plan follows it now.`) }}>{off ? 'Yes, we are playing' : 'Yes, it is over'}</Button>
        <Button size="sm" variant="secondary" onClick={() => { setAnswer('sport', { ...pick, turn: plusDays(today, 7) }); toast('We will ask again in a week.') }}>Not yet</Button>
      </div>
    </Card>
  )
}

/** The date that belonged to the other side of the switch, so tapping back after a mistake brings it back. */
const dates: { off?: string; in?: string } = {}

/** First on Plan and Workout for anyone with a sport: one tap switches the season. On the day they gave, it asks. */
export default function SeasonCard() {
  const { profile, customPlan, setAnswer } = useStore(), pick = profile.sport, today = ymd(new Date())
  if (!pick || !positionOf(pick)) return null
  if (seasonDue(pick, today)) return <SeasonAsk pick={pick} today={today} />
  const phase = phaseOf(pick, today)
  const choose = (season: Season) => {
    if (season === pick.season) return
    if (pick.season) dates[pick.season] = pick.turn
    const next = switchSeason(pick, season, dates[season], today)
    setAnswer('sport', next)
    toast(`${PHASE[phaseOf(next, today)!].label}. ${customPlan ? 'Your own workouts stay the same.' : !pick.on ? 'Your sport tips follow it now.' : season === 'in' ? 'Shorter workouts, same days.' : 'Back to full workouts, same days.'}`)
  }
  return (
    <Card help="season" className="p-3!">
      <div className="mb-2 flex flex-wrap items-center justify-between gap-x-3 px-1">
        <h2 className="text-sm font-bold">{pick.season ? sportText(pick) : 'Are you in season right now?'}</h2>
        <Link to="/sport" className="flex min-h-11 items-center text-sm font-semibold text-accent">{phase === 'pre' ? PHASE.pre.label : 'My sport'}</Link>
      </div>
      <Segmented label="Season" value={pick.season} onChange={choose} options={[{ v: 'in', label: 'In season' }, { v: 'off', label: 'Off season' }]} />
    </Card>
  )
}
