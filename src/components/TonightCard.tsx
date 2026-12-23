import { useNavigate } from 'react-router-dom'
import { clock } from '../lib/dayline'
import { isMinor } from '../lib/shakes'
import { comingNight, nightsFor, nightTip } from '../lib/sleepplan'
import type { Profile } from '../lib/types'
import { useCalendar } from '../lib/useCalendar'
import { useSchedule } from '../lib/useSchedule'
import { ymd } from '../lib/week'
import { useStore } from '../store'
import { Button, Card, LinkButton } from './ui'

/** When to go to bed tonight. In the evening, or all day when tomorrow starts early or tonight ends late. Asks once to set it up. */
export default function TonightCard({ p }: { p: Profile }) {
  const { planner, setPlanner } = useStore(), { busy } = useCalendar(p), { sleep } = useSchedule(p), nav = useNavigate()
  const now = new Date(), today = ymd(now), h = now.getHours()
  const set = !!planner.starts?.length || !!Object.keys(planner.nights ?? {}).length || !!busy
  const no = () => setPlanner((x) => ({ asked: { ...x.asked, sleep: today } }))
  if (!set) return !planner.since || planner.since >= today || planner.asked.sleep ? null : (
    <Card>
      <h2 className="font-bold">When do you have to be up?</h2>
      <p className="mt-1 text-sm text-muted">Tell us when {isMinor(p) ? 'school or practice' : 'work, sports or school'} starts, and we tell you when to go to bed each night.</p>
      <div className="mt-3 flex flex-wrap gap-2"><Button size="sm" onClick={() => { no(); nav('/sleep') }}>Set it up</Button><Button size="sm" variant="ghost" onClick={no}>No thanks</Button></div>
    </Card>
  )
  const n = comingNight(nightsFor({ ...sleep, busy }), now)
  if (!n || !(h >= 17 || h < 4 || n.early || n.late)) return null
  const tip = nightTip(n), t = (m: number) => clock((m + 1440) % 1440).replace(' ', '\u00a0')
  return (
    <Card>
      <p className="text-sm text-muted">{n.day ? 'Your next sleep' : 'Tonight'}</p>
      <h2 className="text-lg font-extrabold">Bed at {t(n.bed)}, up at {t(n.wake)}</h2>
      {n.why.length > 0 && <p className="mt-1 text-sm">{n.why.join(' ')}</p>}
      {tip && <p className="mt-1 text-sm text-muted">{tip}</p>}
      <LinkButton to="/sleep" size="sm" className="mt-3">My sleep schedule</LinkButton>
    </Card>
  )
}
