import { clock, minsOf } from '../lib/dayline'
import { exactText } from '../lib/sleep'
import { otherNight, takeNight, type Night } from '../lib/tracker'
import type { DayCheck } from '../lib/daycheck'
import { useStore } from '../store'
import { Button } from './ui'

export const nightText = (n: Pick<Night, 'bed' | 'up' | 'mins'>): string => `${exactText(n.mins / 60)}, from ${clock(minsOf(n.bed))} to ${clock(minsOf(n.up))}`
/** What the watch says about one night: that it filled it in, or that it differs from what they typed. */
export default function TrackedNight({ date, c, onChange }: { date: string; c?: DayCheck; onChange: (c: DayCheck) => void }) {
  const t = useStore((s) => s.tracker), n = t?.days[date]?.night, other = otherNight(c, t, date)
  if (!n) return null
  if (c?.by) return <p className="mt-2 rounded-2xl bg-surface2 p-3 text-sm"><b>From your tracker:</b> {nightText(n)}. Not right? Change it, and yours stays.</p>
  return other ? <div className="mt-2 rounded-2xl bg-surface2 p-3 text-sm"><p><b>Your tracker says:</b> {nightText(other)}. We kept what you typed.</p><Button size="sm" variant="secondary" className="mt-2" onClick={() => onChange(takeNight(c, other))}>Use my tracker's night</Button></div> : null
}
