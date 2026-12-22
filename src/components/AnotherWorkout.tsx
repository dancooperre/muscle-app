import { DAY_NAMES, ORDINAL, dayCap, habitDay, isDouble, tiredNote } from '../lib/another'
import type { Profile } from '../lib/types'
import { parseYmd, weekdayIndex, ymd } from '../lib/week'
import { useStore } from '../store'
import { Button, Card, Why } from './ui'

/** At the bottom of a finished workout. `no` is the workout this would be, 2 for the second one today. */
export default function AnotherWorkout({ p, no, sets, date, onGo }: { p: Profile; no: number; sets: number; date: string; onGo: () => void }) {
  const { planner, setPlanner } = useStore()
  if (no > dayCap(p)) return dayCap(p) < 2 ? null : <Card><p className="font-semibold">That is enough for today.</p><p className="mt-1 text-sm text-muted">Rest, food and sleep build the muscle now.</p></Card>
  const planned = no === 2 && isDouble(planner, p, date), note = tiredNote(sets, no), day = weekdayIndex(parseYmd(date))
  return (
    <Card tone={planned ? 'hero' : 'default'}>
      <h2 className="font-bold">{planned ? `Your second workout for ${DAY_NAMES[day]}` : 'Want to do another workout?'}</h2>
      <p className="mt-1 text-sm text-muted">{planned ? 'It trains other muscles. Skip it any time.' : 'We pick muscles you did not train yet today. The rest of your week stays the same.'}</p>
      {note && <p className="mt-2 text-sm">{note}</p>}
      <Button block className="mt-3" variant={planned ? 'primary' : 'secondary'} icon="workout" onClick={onGo}>{planned ? 'See my second workout' : 'Do another workout'}</Button>
      {planned && <Button block size="sm" variant="ghost" className="mt-1" onClick={() => setPlanner((x) => ({ doubles: (x.doubles ?? []).filter((d) => d !== day) }))}>Stop planning it on {DAY_NAMES[day]}s</Button>}
      <Why>One good workout a day is enough to grow, so this is only for people who enjoy more. {ORDINAL[dayCap(p)]} is the most in one day at your {p.age < 18 ? 'age' : 'level'}.</Why>
    </Card>
  )
}

/** Sunday: they did an extra workout on the same day 3 weeks in a row. Only added when they say yes. */
export function DoubleOffer({ p }: { p: Profile }) {
  const { sessions, planner, setPlanner } = useStore(), today = ymd(new Date()), day = habitDay(sessions, planner, p, today)
  if (day === undefined) return null
  return (
    <Card tone="hero">
      <h2 className="text-lg font-bold leading-snug">Do you want me to add a second workout on {DAY_NAMES[day]}?</h2>
      <p className="mt-1 text-sm text-muted">You did an extra workout on {DAY_NAMES[day]} 3 weeks in a row.</p>
      <div className="mt-3 flex flex-wrap gap-2">
        <Button size="sm" onClick={() => setPlanner((x) => ({ doubles: [...(x.doubles ?? []), day].sort() }))}>Yes, add it</Button>
        <Button size="sm" variant="secondary" onClick={() => setPlanner((x) => ({ asked: { ...x.asked, [`double:${day}`]: today } }))}>No thanks</Button>
      </div>
      <Why>It shows after your normal workout that day and trains other muscles. You can skip it or stop it any time, and it never counts as missed.</Why>
    </Card>
  )
}
