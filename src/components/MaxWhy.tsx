import type { MaxEst } from '../lib/strength'
import type { Units } from '../lib/types'
import { fmtMax, fmtWeight } from '../lib/units'
import { Why } from './ui'

/** Their max on a main lift, and which percentage of it they train with today. */
export default function MaxWhy({ max, kg, reps, testing, units }: { max: MaxEst; kg: number; reps: number; testing: boolean; units: Units }) {
  const m = max.kg ?? 0, pct = m > 0 ? Math.round((kg / m) * 100) : 0
  return (
    <Why label={`${max.real ? 'Your max' : 'Estimated max'}: ${fmtMax(m, units)}${!testing && pct > 0 ? `. Today: ${pct}% of it` : ''}`}>
      {max.real ? 'The heaviest weight you lifted once with clean form.' : 'About what you could lift once, worked out from your sets of more reps. Find your real one with a max test.'}
      {!testing && pct > 0 ? ` ${reps} reps at ${fmtWeight(kg, units)} is ${pct}% of it. Most people can do about 8 clean reps at 80%.` : ''}
    </Why>
  )
}
