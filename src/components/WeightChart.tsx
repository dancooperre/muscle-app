import type { Period } from '../lib/spans'
import type { Units } from '../lib/types'
import { trendPoints, type Daily } from '../lib/trend'
import { kgToLb, weightUnit } from '../lib/units'
import { parseYmd } from '../lib/week'
import TrendChart, { type ChartPoint } from './TrendChart'

/** Weekly average weight, every weigh-in, and where the plan aims. */
export default function WeightChart({ weights, from, to, aim, path, units, height, period }: { weights: Daily; from: string; to: string; aim?: { min: number; max: number }; /** where they are headed, a point a week */ path?: { date: string; kg: number }[]; units: Units; height?: number; period?: Period }) {
  const u = (kg: number) => (units === 'metric' ? kg : kgToLb(kg))
  const seen: ChartPoint[] = trendPoints(weights, from, to, path ? undefined : aim).map((x) => ({ t: x.t, date: x.date, line: x.avg === undefined ? undefined : u(x.avg), dot: x.kg === undefined ? undefined : u(x.kg), band: x.band && ([u(x.band[0]), u(x.band[1])] as [number, number]) }))
  if (seen.length < 2) return <p className="text-sm text-muted">{Object.keys(weights).length < 2 ? 'Your chart starts after your second weigh-in.' : 'Not enough weigh-ins in this time. Pick a longer time, or weigh in again.'}</p>
  const a = seen[0].line, b = seen[seen.length - 1].line
  const byDate = new Map(seen.map((x) => [x.date, x]))
  for (const x of path ?? []) byDate.set(x.date, { ...(byDate.get(x.date) ?? { date: x.date, t: parseYmd(x.date).getTime() }), plan: u(x.kg) })
  const points = [...byDate.values()].sort((x, y) => x.t - y.t)
  return <TrendChart points={points} unit={weightUnit(units)} lineName="7-day average" dotName="Weigh-in" planName={path ? 'Your path' : undefined} bandName={aim && !path ? 'Target range' : undefined} height={height} period={period}
    label={`Body weight, from ${a?.toFixed(1)} to ${b?.toFixed(1)} ${weightUnit(units)}. Use Show the numbers for every day.`} />
}
