import { useState } from 'react'
import type { Units } from '../lib/types'
import { barKg, barbellLoadable, nearest, nextAbove, nextBelow, platesPerSide } from '../lib/loading'
import { floorLoad } from '../lib/spot'
import { fmtWeight, readWeight, showPlate, showWeight, weightUnit } from '../lib/units'
import { Sheet } from './food'
import Icon from './Icon'
import { Chip, LinkButton, cx } from './ui'

const BARS: Record<Units, number[]> = { metric: [20, 15, 10], imperial: [45, 35, 15] }
const btn = 'flex size-14 shrink-0 items-center justify-center rounded-2xl border border-line bg-surface2 transition active:scale-95 disabled:opacity-30'

/** "Each side: 45 + 10 lb" */
export function sideText(kg: number, platesKg: number[], units: Units, bar = barKg(units)): string | undefined {
  const per = platesPerSide(kg, platesKg, bar)
  return per ? (per.length ? `Each side: ${per.map((x) => showPlate(x, units)).join(' + ')} ${weightUnit(units)}` : 'Just the bar') : undefined
}

/** Which plates go on the bar, only with plates they own. */
export default function PlateCalc({ start, platesKg, units, onClose }: { start?: number; platesKg: number[]; units: Units; onClose: () => void }) {
  const [barU, setBarU] = useState(BARS[units][0])
  const bar = barU === BARS[units][0] ? barKg(units) : readWeight(barU, units)
  const list = barbellLoadable(platesKg, bar)
  const [want, setWant] = useState(start ?? nearest(list, bar * 2))
  const [text, setText] = useState<string>()
  const kg = list.length ? Math.max(list[0], floorLoad(list, want)) : bar
  const per = platesPerSide(kg, platesKg, bar) ?? []
  const exact = Math.abs(kg - want) < 0.05
  const down = nextBelow(list, kg), up = nextAbove(list, kg)
  const big = Math.max(...platesKg, 1)
  const set = (v: number) => { setWant(v); setText(undefined) }
  return (
    <Sheet title="Plate calculator" onClose={onClose}>
      <div className="flex items-center justify-between gap-2">
        <button aria-label="Lighter" className={btn} disabled={down === undefined} onClick={() => down !== undefined && set(down)}><Icon name="minus" size={22} /></button>
        <label className="min-w-0 flex-1 text-center"><span className="sr-only">Total weight</span>
          <input inputMode="decimal" value={text ?? String(showWeight(want, units))} onFocus={(e) => e.target.select()} className="w-full bg-transparent text-center text-5xl font-extrabold tabular-nums outline-none"
            onChange={(e) => { const t = e.target.value.replace(/[^\d.,]/g, '').slice(0, 6), n = Number(t.replace(',', '.')); setText(t); if (n > 0) setWant(readWeight(n, units)) }} onBlur={() => setText(undefined)} />
          <span className="text-muted">{weightUnit(units)} in total</span></label>
        <button aria-label="Heavier" className={btn} disabled={up === undefined} onClick={() => up !== undefined && set(up)}><Icon name="plus" size={22} /></button>
      </div>
      <div aria-hidden className="flex h-36 items-center justify-center overflow-hidden rounded-2xl bg-surface2 px-3">
        <span className="h-3 w-10 bg-muted" /><span className="h-7 w-2 rounded-sm bg-muted" />
        {per.map((x, i) => <span key={i} className={cx('mx-px flex w-8 items-center justify-center rounded-md bg-accent text-xs font-bold text-accent-ink')} style={{ height: `${Math.max(34, 40 + 60 * (x / big))}%` }}>{showPlate(x, units)}</span>)}
        <span className="h-3 w-14 rounded-r bg-muted" />
      </div>
      <p role="status" className="text-center text-xl font-bold">{per.length ? `Each side: ${per.map((x) => showPlate(x, units)).join(' + ')} ${weightUnit(units)}` : 'Just the bar'}</p>
      {!exact && <p className="text-center text-sm text-muted">{want < kg ? `That is less than the bar. The bar alone is ${fmtWeight(kg, units)}.` : `With your plates the closest you can load is ${fmtWeight(kg, units)}.`}</p>}
      <div><p className="mb-2 text-sm font-semibold">Your bar</p><div className="flex flex-wrap gap-2" role="group" aria-label="Your bar">{BARS[units].map((b) => <Chip key={b} on={barU === b} onClick={() => setBarU(b)}>{b} {weightUnit(units)}</Chip>)}</div></div>
      {platesKg.length === 0 && <div><p className="text-sm text-muted">We do not know your plates yet.</p><LinkButton to="/quiz?edit=equipment" size="sm" className="mt-2">Add my plates</LinkButton></div>}
    </Sheet>
  )
}
