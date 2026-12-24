import { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import type { StickerId } from './Sticker'
import { holiday, holidayOff, holidayOn, seasonOn, season, trainOn } from '../lib/holidays'
import { weekDays } from '../lib/daytarget'
import { trainedDays } from '../lib/history'
import { isStarted } from '../lib/session'
import type { Profile } from '../lib/types'
import { parseYmd, weekKey } from '../lib/week'
import { useStore } from '../store'
import ActivityLogCard from './ActivityLogCard'
import Sticker from './Sticker'
import { Button, Card, LinkButton, Why } from './ui'

/** On a holiday: a hello, and on a day off "Did you work out today?" with a way to train anyway. */
export default function HolidayCard({ p, date }: { p: Profile; date: string }) {
  const s = useStore(), nav = useNavigate(), prefs = s.planner.holidays
  const [open, setOpen] = useState(false)
  const id = holidayOn(date, prefs)
  if (!id) return null
  const h = holiday(id), off = !!holidayOff(date, prefs), did = trainedDays(s).has(date), look = seasonOn(date)
  const more: StickerId[] = (look ? season(look).hang : []).filter((x) => x !== h.sticker).slice(0, 2)
  const train = () => {
    const t = trainOn(prefs, date, (holidays) => weekDays({ ...s, planner: { ...s.planner, holidays } }, p, weekKey(parseYmd(date)), date).days, (d) => !!d.doneBy || isStarted(s.sessions[d.date]))
    s.setPlanner({ holidays: t.prefs })
    if (t.from) s.moveWorkout(t.from, date)
    nav('/workout')
  }
  return (
    <>
      <Card tone="hero" help="holiday">
        <div className="flex items-center gap-3">
          <Sticker id={h.sticker} size={64} tilt={-6} />
          <div className="min-w-0 flex-1">
            <h2 className="text-xl font-extrabold leading-tight">{h.greet}{p.name ? `, ${p.name}` : ''}!</h2>
            <p className="mt-1 text-sm text-muted">{did ? 'You worked out today. Now enjoy the rest of the day.' : off ? 'Today is an off day. Rest, eat well and have fun. It never counts as missed.' : 'Your plan goes on as normal today.'}</p>
          </div>
          {more.length > 0 && <div className="hidden min-[360px]:block">{more.map((x, i) => <Sticker key={x} id={x} size={28} tilt={i ? 10 : -10} className="block" />)}</div>}
        </div>
        {off && !did && !open && (
          <div className="mt-3">
            <p className="font-semibold">Did you work out today?</p>
            <div className="mt-2 flex flex-wrap gap-2"><Button size="sm" variant="primary" onClick={() => setOpen(true)}>Yes, add it</Button><Button size="sm" variant="secondary" onClick={train}>I want to train today</Button></div>
          </div>
        )}
        {off && <Why>Big holidays are off days, so nobody has to choose between family and the gym. Your workout moves to a free day later this week when there is one. You choose which holidays are off.</Why>}
        <LinkButton to="/holidays" size="sm" variant="ghost" className="mt-1">Change holidays and looks</LinkButton>
      </Card>
      {open && <ActivityLogCard lifting onSaved={() => setOpen(false)} />}
    </>
  )
}
