import { useState } from 'react'
import { markText, marks, type Period } from '../lib/spans'
import { parseYmd } from '../lib/week'
import { Area, CartesianGrid, ComposedChart, Line, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts'

export interface ChartPoint { t: number; date: string; line?: number; dot?: number; /** where they are headed */ plan?: number; band?: [number, number] }
const DAY = new Intl.DateTimeFormat('en-US', { month: 'short', day: 'numeric' })
const axis = { fontSize: 12, fill: 'var(--color-muted)' }

/** One line over time, with an optional shaded target range and a second, thinner line through the single measurements. Units are already in the values. */
export default function TrendChart({ points, unit, lineName, dotName, bandName, planName, height = 200, label, curve = 'linear', period }: { points: ChartPoint[]; unit: string; lineName: string; dotName?: string; bandName?: string; planName?: string; height?: number; label: string; /** the whole week, month or year on the line below, also the days that still have to come */ period?: Period; curve?: 'linear' | 'monotone' }) {
  const [table, setTable] = useState(false)
  const nums = points.flatMap((p) => [p.line, p.dot, p.plan, ...(p.band ?? [])]).filter((x): x is number => x !== undefined)
  const lo = Math.min(...nums), hi = Math.max(...nums), pad = Math.max((hi - lo) * 0.12, hi * 0.005, 0.5)
  const val = (v: number) => `${Math.round(v * 10) / 10} ${unit}`
  const few = points.length < 25, ticks = period && marks(period)?.map((d) => parseYmd(d).getTime())
  return (
    <figure>
      <div role="img" aria-label={label} style={{ height }} className="-ml-1">
        <ResponsiveContainer width="100%" height="100%">
          <ComposedChart data={points} margin={{ top: 8, right: 12, bottom: 0, left: 0 }} accessibilityLayer={false}>
            <CartesianGrid vertical={false} stroke="var(--color-line)" />
            <XAxis dataKey="t" type="number" scale="time" domain={ticks ? [parseYmd(period!.from).getTime(), parseYmd(period!.to).getTime()] : ['dataMin', 'dataMax']} ticks={ticks} tickFormatter={(t: number) => (period ? markText(period.span, t) : DAY.format(t))} tick={axis} tickLine={false} axisLine={false} minTickGap={ticks ? 4 : 36} interval={ticks ? 'preserveStart' : undefined} tickCount={4} />
            <YAxis width={44} domain={[Math.floor(lo - pad), Math.ceil(hi + pad)]} allowDecimals={false} tickCount={4} tick={axis} tickLine={false} axisLine={false} />
            <Tooltip isAnimationActive={false} cursor={{ stroke: 'var(--color-muted)', strokeWidth: 1 }} content={({ active, payload }) => {
              const p = active ? (payload?.[0]?.payload as ChartPoint | undefined) : undefined
              return p ? (
                <div className="rounded-xl border border-line bg-surface2 px-3 py-2 text-sm text-text shadow-lg">
                  <p className="text-muted">{DAY.format(p.t)}</p>
                  {p.line !== undefined && <p><b>{val(p.line)}</b> {lineName.toLowerCase()}</p>}
                  {dotName && p.dot !== undefined && <p>{val(p.dot)} {dotName.toLowerCase()}</p>}
                  {planName && p.plan !== undefined && <p>{val(p.plan)} {planName.toLowerCase()}</p>}
                  {bandName && p.band && <p className="text-muted">{bandName}: {Math.round(p.band[0] * 10) / 10} to {val(p.band[1])}</p>}
                </div>
              ) : null
            }} />
            {bandName && <Area dataKey="band" stroke="none" fill="var(--color-muted)" fillOpacity={0.22} isAnimationActive={false} activeDot={false} />}
            {planName && <Line dataKey="plan" stroke="var(--color-text)" strokeWidth={2} strokeDasharray="5 5" connectNulls dot={false} activeDot={false} isAnimationActive={false} />}
            {dotName && <Line dataKey="dot" type="linear" stroke="var(--color-muted)" strokeWidth={1.5} strokeLinejoin="round" connectNulls dot={points.length < 100 ? { r: 3, fill: 'var(--color-muted)', stroke: 'none' } : false} activeDot={false} isAnimationActive={false} />}
            <Line dataKey="line" type={curve} stroke="var(--color-accent)" strokeWidth={2.5} strokeLinecap="round" connectNulls isAnimationActive={false}
              dot={!dotName && few ? { r: 4, fill: 'var(--color-accent)', stroke: 'var(--color-surface)', strokeWidth: 2 } : false} activeDot={{ r: 5, fill: 'var(--color-accent)', stroke: 'var(--color-surface)', strokeWidth: 2 }} />
          </ComposedChart>
        </ResponsiveContainer>
      </div>
      <figcaption className="mt-1 flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-muted">
        {(dotName || bandName || planName) && <span className="flex items-center gap-1.5"><span aria-hidden className="h-0.5 w-4 rounded bg-accent" />{lineName}</span>}
        {dotName && <span className="flex items-center gap-1.5"><span aria-hidden className="relative h-0.5 w-4 rounded bg-muted"><span className="absolute left-1/2 top-1/2 size-1.5 -translate-x-1/2 -translate-y-1/2 rounded-full bg-muted" /></span>{dotName}</span>}
        {planName && <span className="flex items-center gap-1.5"><span aria-hidden className="w-4 border-t-2 border-dashed border-text" />{planName}</span>}
        {bandName && <span className="flex items-center gap-1.5"><span aria-hidden className="h-3 w-4 rounded-sm bg-muted/25" />{bandName}</span>}
        <button type="button" aria-expanded={table} onClick={() => setTable(!table)} className="ml-auto min-h-11 px-1 text-sm font-medium text-accent">{table ? 'Hide the numbers' : 'Show the numbers'}</button>
      </figcaption>
      {table && (
        <div className="max-h-64 overflow-y-auto">
          <table className="w-full text-left text-sm tabular-nums"><thead><tr className="text-muted"><th className="py-1 font-medium">Day</th><th className="py-1 font-medium">{lineName}</th>{dotName && <th className="py-1 font-medium">{dotName}</th>}{planName && <th className="py-1 font-medium">{planName}</th>}</tr></thead>
            <tbody>{[...points].reverse().map((p) => <tr key={p.date} className="border-t border-line"><td className="py-1.5">{DAY.format(p.t)}</td><td>{p.line === undefined ? '' : val(p.line)}</td>{dotName && <td>{p.dot === undefined ? '' : val(p.dot)}</td>}{planName && <td>{p.plan === undefined ? '' : val(p.plan)}</td>}</tr>)}</tbody></table>
        </div>
      )}
    </figure>
  )
}
