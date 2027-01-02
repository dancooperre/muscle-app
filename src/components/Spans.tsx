import { useState, type ReactNode } from 'react'
import { SPANS, averageIn, gainIn, periodAt, pieces, piecesOf, type Period, type Series, type Span } from '../lib/spans'
import type { Daily } from '../lib/trend'
import { parseYmd } from '../lib/week'
import TrendChart from './TrendChart'
import { Fold } from './Simple'
import { IconButton, cx } from './ui'

/** The numbers of one time as a line, or a word when there are too few. */
export function Line({ days, val, period, today, unit, name }: { days: string[]; val: (d: string) => number; period: Period; today: string; unit: string; name: string }) {
  const l = days.filter((d) => d >= period.from && d <= period.to && d <= today)
  return l.length > 1 ? <TrendChart points={l.map((d) => ({ t: parseYmd(d).getTime(), date: d, line: val(d) }))} period={period} unit={unit} lineName={name} height={170} label={`${name}, ${period.days}`} /> : <p className="text-center text-sm text-muted">The line starts with 2 numbers in this time.</p>
}
const BY: Record<Span, string> = { week: '', month: 'Week by week', year: 'Month by month', total: 'Year by year' }
/** Week, month, year and total as four buttons with the gain on each, or the average (`average`, for sleep). A tap shows that time, and the arrows go back to earlier ones. */
export default function Spans({ series, today, name, round, unit, children, average, start = 'month', back, show = String, say = (v) => `${v} ${unit}` }: { series: Series; today: string; /** what it is, such as "Weight" */ name: string; /** a change in the unit people see, rounded */ round: (gain: number) => number; unit: string; children?: (p: Period) => ReactNode; /** show the average of these numbers and not what changed */ average?: Daily; /** the time that is open first */ start?: Span; /** the arrows always go back this far, to fill in days that are empty */ back?: string; /** an average on a button, such as "8:32" */ show?: (v: number) => string; /** and in words, such as "8 h 32 min" */ say?: (v: number) => string }) {
  const [span, setSpan] = useState<Span>(start), [shift, setShift] = useState(0)
  const first = series.days[0] ?? today, now = periodAt(span, today, first, shift), valueOf = (x: Period) => (average ? averageIn(average, x) : gainIn(series, x, today)), list = average ? piecesOf(now, today, valueOf) : pieces(series, now, today)
  const num = (g: number) => { const v = round(g); return average ? show(v) : v === 0 ? '0' : `${v > 0 ? '+' : '−'}${Math.abs(v)}` }
  const said = (g?: number) => { if (g === undefined) return average ? 'nothing filled in yet' : 'nothing to compare yet'; const v = round(g); return average ? `${say(v)} on average` : v === 0 ? 'the same' : `${v > 0 ? 'up' : 'down'} ${Math.abs(v)} ${unit}` }
  const gain = valueOf(now)
  return (
    <div>
      <div role="group" aria-label={`${name}: time shown`} className="grid grid-cols-2 gap-1.5 min-[23rem]:grid-cols-4">{SPANS.map((k) => {
        const x = periodAt(k, today, first), g = valueOf(x)
        return (
          <button key={k} type="button" aria-pressed={k === span} aria-label={`${x.label}, ${said(g)}`} onClick={() => { setSpan(k); setShift(0) }} className={cx('flex min-h-18 min-w-0 flex-col items-center justify-center rounded-2xl border px-0.5 py-2 active:scale-[.97]', k === span ? 'border-accent bg-accent/10' : 'border-line bg-surface2')}>
            <span className={cx('max-w-full truncate text-xs font-semibold', k === span ? 'text-accent' : 'text-muted')}>{x.label}</span>
            <span className="mt-0.5 whitespace-nowrap text-lg font-extrabold leading-tight tabular-nums">{g === undefined ? '–' : num(g)}</span>
            <span className="text-xs text-muted">{unit}</span>
          </button>
        )
      })}</div>
      <div className="mt-3 flex items-center gap-2">
        {span !== 'total' && <IconButton icon="back" label={`Earlier ${span}`} disabled={now.from <= (back && back < first ? back : first)} onClick={() => setShift(shift - 1)} />}
        <p role="status" className="min-w-0 flex-1 text-center text-sm"><b className="block">{now.days}</b><span className="text-muted">{gain === undefined ? (average ? 'Nothing filled in yet' : 'Not enough numbers in this time yet') : average ? `${name}: ${said(gain)}` : round(gain) === 0 ? 'About the same' : `${name} ${said(gain)}`}</span></p>
        {span !== 'total' && <IconButton icon="chevron" label={`Later ${span}`} disabled={shift === 0} onClick={() => setShift(shift + 1)} />}
      </div>
      {children && <div className="mt-3">{children(now)}</div>}
      {list.length > 1 && <div className="mt-3"><Fold title={BY[span]} note={`The ${average ? 'average' : 'gain'} of each ${span === 'month' ? 'week, Monday to Sunday' : span === 'year' ? 'month' : 'year'}`}><ul className="divide-y divide-line text-sm">{list.map((x) => <li key={x.key} className="flex justify-between gap-3 py-2"><span>{x.label}</span><b className="shrink-0 tabular-nums">{num(x.gain)} {unit}</b></li>)}</ul></Fold></div>}
    </div>
  )
}
