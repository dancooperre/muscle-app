import { PHASE, plusDays, seasonDue } from '../lib/season'
import { positionOf, sportText, type SportPick } from '../lib/sportplan'
import { toast } from '../lib/toast'
import { ymd } from '../lib/week'
import { useStore } from '../store'
import { Button, Card } from './ui'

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

/** On the Plan tab: asks once whether an athlete is in season, and again on the day that changes. */
export default function SeasonCard() {
  const { profile, planner, setPlanner, setAnswer } = useStore(), pick = profile.sport, today = ymd(new Date())
  if (!pick || !positionOf(pick)) return null
  if (seasonDue(pick, today)) return <SeasonAsk pick={pick} today={today} />
  if (pick.season || planner.asked.season) return null
  const choose = (season: 'in' | 'off') => { setAnswer('sport', { ...pick, season, turn: undefined }); toast(`${PHASE[season].label}. Saved.`) }
  return (
    <Card>
      <h2 className="font-bold">Are you in season right now?</h2>
      <p className="mt-1 text-sm text-muted">{sportText(pick)}: in season you need stamina and fresh legs, off season is for getting bigger and stronger. Your workout days stay the same.</p>
      <div className="mt-3 flex flex-wrap gap-2"><Button size="sm" onClick={() => choose('in')}>In season</Button><Button size="sm" onClick={() => choose('off')}>Off season</Button><Button size="sm" variant="ghost" onClick={() => setPlanner((x) => ({ asked: { ...x.asked, season: today } }))}>Not now</Button></div>
    </Card>
  )
}
