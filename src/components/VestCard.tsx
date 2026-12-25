import { useMemo } from 'react'
import { weekDays } from '../lib/daytarget'
import { shortDate } from '../lib/timeset'
import type { Profile } from '../lib/types'
import { fmtWeight } from '../lib/units'
import { vestClosed, vestDay, vestRace, vestWeek, type VestState } from '../lib/vest'
import { addDays, parseYmd, weekKey } from '../lib/week'
import { useStore } from '../store'
import { Card, LinkButton } from './ui'

/** This week with the vest: how heavy, how long, how often and on which day. */
export function VestThisWeek({ p, v, today }: { p: Profile; v: VestState; today: string }) {
  const s = useStore(), { units, planner, health } = s
  const day = useMemo(() => {
    const d = parseYmd(today)
    return vestDay(weekDays(s, p, weekKey(d), today).days, weekDays(s, p, weekKey(addDays(d, 7)), today).days, today)
  }, [s, p, today])
  const closed = vestClosed(p, health, today), race = vestRace(planner, p.sport?.id, today), w = vestWeek(p, v, today, units)
  if (closed) return <p className="text-sm"><b>Not now.</b> {closed}</p>
  if (race) return <p className="text-sm"><b>{race.date === today ? 'No vest today' : 'No vest before your race'}.</b> {race.title}{race.date === today ? ' is today' : ` is on ${shortDate(race.date)}`}. Run light, and put it on again after.</p>
  if (w.how === 'off') return <p className="text-sm"><b>Week {w.week}: no vest.</b> {w.text}</p>
  return (
    <div className="text-sm">
      <p className="text-lg font-bold">{w.how === 'walk' ? 'Walk' : 'Run'} with {fmtWeight(w.kg, units)}, {w.mins}</p>
      <p className="mt-1">{w.times}{day ? `. Best day: ${day.date === today ? 'today' : day.name}` : ''}.</p>
      <p className="mt-1 text-muted">{w.text}{day ? '' : ' Every day this week is too close to a leg workout, so the vest can wait.'}</p>
      {p.vestKg !== undefined && p.vestKg > w.kg + 0.05 && <p className="mt-2 rounded-xl bg-surface2 p-3">Your vest weighs {fmtWeight(p.vestKg, units)}. Take weight out until it is {fmtWeight(w.kg, units)}, and count the empty vest too. If you can not, leave it off for now.</p>}
    </div>
  )
}
/** On the Plan tab, only for people who turned it on. */
export default function VestCard({ p, today }: { p: Profile; today: string }) {
  const vest = useStore((s) => s.vest)
  if (!vest || vestClosed(p, undefined, today)) return null
  return <Card><div className="mb-2 flex items-start justify-between gap-2"><h2 className="font-bold">Running with your vest</h2><LinkButton to="/vest" size="sm">Open</LinkButton></div><VestThisWeek p={p} v={vest} today={today} /></Card>
}
