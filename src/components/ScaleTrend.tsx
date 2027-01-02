import { useState } from 'react'
import { SCALE_NUMBERS, type ScaleId } from '../data/scale'
import { fmtNumber, numbersFor, readingsOf, showNumber, steadySeries, typicalFor, unitOf, weightOn } from '../lib/scale'
import { isMinor } from '../lib/shakes'
import { shortDate } from '../lib/timeset'
import type { Profile } from '../lib/types'
import { parseYmd, ymd } from '../lib/week'
import { useStore } from '../store'
import Spans from './Spans'
import TrendChart from './TrendChart'
import { Card, Chip, LinkButton, Why } from './ui'

/** Body fat and the other numbers of their scale, next to weight: one at a time, by week, month, year and total. */
export default function ScaleTrend({ p }: { p: Profile }) {
  const { scale, weights, units, food } = useStore(), today = ymd(new Date()), teen = isMinor(p)
  const typed = SCALE_NUMBERS.some((x) => Object.keys(scale[x.id] ?? {}).length > 0)
  const have = numbersFor(p.age, !!food.hideNumbers).filter((x) => (typed || x.id !== 'bmi') && Object.keys(readingsOf(x.id, scale, weights, p)).length > 0)
  const [pick, setPick] = useState<ScaleId>()
  const x = have.find((k) => k.id === pick) ?? have[0]
  if (!x) return (
    <Card help="scale">
      <h2 className="font-bold">Does your scale show more?</h2>
      <p className="mb-3 mt-1 text-sm text-muted">Body fat, muscle, water and more. Type in what yours shows, and see how it changes over time.</p>
      <LinkButton to="/scale" size="sm" icon="plus">Add my scale numbers</LinkButton>
    </Card>
  )
  const all = readingsOf(x.id, scale, weights, p), series = steadySeries(all), last = series.days[series.days.length - 1], unit = unitOf(x, units), typical = typicalFor(x.id, p, units, weightOn(weights, today) ?? p.weightKg)
  return (
    <Card help="scale">
      <div className="mb-3 flex flex-wrap items-center justify-between gap-2"><h2 className="font-bold">From your scale</h2><LinkButton to="/scale" size="sm" icon="plus">Add numbers</LinkButton></div>
      <div className="flex flex-wrap gap-2" role="group" aria-label="Number shown">{have.map((k) => <Chip key={k.id} on={k.id === x.id} onClick={() => setPick(k.id)}>{k.label}</Chip>)}</div>
      <p className="mt-4"><b className="text-3xl font-extrabold tabular-nums">{fmtNumber(x, all[last], units)}</b> <span className="text-sm text-muted">{x.label}, {shortDate(last)}</span></p>
      <p className="mt-1 text-sm text-muted">{x.what}</p>
      {typical && <p className="mt-2 rounded-2xl bg-surface2 p-3 text-sm">{typical}</p>}
      {teen && <p className="mt-2 rounded-2xl bg-surface2 p-3 text-sm">Your body is still growing, so there is no number to aim for. If one worries you, talk to a parent or your doctor.</p>}
      <div className="mt-4"><Spans key={x.id} series={series} today={today} name={x.label} unit={unit} round={(g) => showNumber(x, g, units)}>{(t) => {
        const l = series.days.filter((d) => d >= t.from && d <= t.to && d <= today)
        return l.length > 1 ? <TrendChart points={l.map((d) => ({ t: parseYmd(d).getTime(), date: d, line: showNumber(x, series.at(d)!, units), dot: showNumber(x, all[d], units) }))} period={t} unit={unit} lineName="Average" dotName="Reading" height={170} label={`${x.label}, ${t.days}`} /> : <p className="text-center text-sm text-muted">The line starts with 2 numbers in this time.</p>
      }}</Spans></div>
      <Why label="How sure is this?">A home scale guesses these numbers from a small current through your feet. One reading can be off by a lot, so look at the line over weeks, not at one day. The line is the average of 7 days. Nothing here changes your plan.</Why>
    </Card>
  )
}
