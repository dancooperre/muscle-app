import { useNavigate } from 'react-router-dom'
import type { StickerId } from './Sticker'
import { holiday, holidaysAt, holidayOff, holidayOn, seasonOn, season, trainOn } from '../lib/holidays'
import { weekDays } from '../lib/daytarget'
import { trainedDays } from '../lib/history'
import { isStarted } from '../lib/session'
import type { Profile } from '../lib/types'
import { parseYmd, weekKey } from '../lib/week'
import { useStore } from '../store'
import { badgeOf } from '../lib/holidaybadges'
import { Medal } from './badges'
import RestAsk from './RestAsk'
import Sticker from './Sticker'
import { Card, LinkButton, Why } from './ui'

/** On a holiday: a hello, and on a day off "Do you want to work out today?" (RestAsk). */
export default function HolidayCard({ p, date }: { p: Profile; date: string }) {
  const s = useStore(), nav = useNavigate(), prefs = s.planner.holidays
  const id = holidayOn(date, prefs)
  if (!id) return null
  const h = holiday(id), off = !!holidayOff(date, prefs), done = trainedDays(s), did = done.has(date), earned = [...done].some((d) => holidaysAt(d).includes(id)), look = seasonOn(date)
  const more: StickerId[] = (look ? season(look).hang : []).filter((x) => x !== h.sticker).slice(0, 2)
  const train = () => {
    const t = trainOn(prefs, date, (holidays) => weekDays({ ...s, planner: { ...s.planner, holidays } }, p, weekKey(parseYmd(date)), date).days, (d) => !!d.doneBy || isStarted(s.sessions[d.date]))
    s.setPlanner({ holidays: t.prefs })
    if (t.from) s.moveWorkout(t.from, date)
    nav('/workout')
  }
  return (
    <Card tone="hero" help="holiday">
      <div className="flex items-center gap-3">
        <Sticker id={h.sticker} size={64} tilt={-6} />
        <div className="min-w-0 flex-1">
          <h2 className="text-xl font-extrabold leading-tight">{h.greet}{p.name ? `, ${p.name}` : ''}!</h2>
          <p className="mt-1 text-sm text-muted">{did ? 'You worked out today. Now enjoy the rest of the day.' : off ? 'Today is an off day. Rest, eat well and have fun. It never counts as missed.' : 'Your plan goes on as normal today.'}</p>
        </div>
        {more.length > 0 && <div className="hidden min-[360px]:block">{more.map((x, i) => <Sticker key={x} id={x} size={28} tilt={i ? 10 : -10} className="block" />)}</div>}
      </div>
      {off && !did && <RestAsk p={p} date={date} onTrain={train}>
        {!earned && <p className="mt-2 flex items-center gap-3 text-sm text-muted"><Medal badge={badgeOf(id)} className="size-14" /><span>Any workout today, even a short one, earns the {h.name} badge.</span></p>}
      </RestAsk>}
      {off && <Why>Big holidays are off days, so nobody has to choose between family and the gym. Your workout moves to a free day later this week when there is one. You choose which holidays are off.</Why>}
      <LinkButton to="/holidays" size="sm" variant="ghost" className="mt-1">Change holidays and looks</LinkButton>
    </Card>
  )
}
