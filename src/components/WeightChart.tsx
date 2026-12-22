import type { Units } from '../lib/types'
import { trendPoints, type Daily } from '../lib/trend'
import { kgToLb, weightUnit } from '../lib/units'
import TrendChart from './TrendChart'

/** Weekly average weight, every weigh-in, and where the plan aims. */
export default function WeightChart({ weights, from, to, aim, units, height }: { weights: Daily; from: string; to: string; aim?: { min: number; max: number }; units: Units; height?: number }) {
  const u = (kg: number) => (units === 'metric' ? kg : kgToLb(kg))
  const points = trendPoints(weights, from, to, aim).map((x) => ({ t: x.t, date: x.date, line: x.avg === undefined ? undefined : u(x.avg), dot: x.kg === undefined ? undefined : u(x.kg), band: x.band && ([u(x.band[0]), u(x.band[1])] as [number, number]) }))
  if (points.length < 2) return <p className="text-sm text-muted">Your chart starts after your second weigh-in.</p>
  const a = points[0].line, b = points[points.length - 1].line
  return <TrendChart points={points} unit={weightUnit(units)} lineName="7-day average" dotName="Weigh-in" bandName={aim ? 'Target range' : undefined} height={height}
    label={`Body weight, from ${a?.toFixed(1)} to ${b?.toFixed(1)} ${weightUnit(units)}. Use Show the numbers for every day.`} />
}
