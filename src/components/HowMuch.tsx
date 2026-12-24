import { useState } from 'react'
import type { Food } from '../data/foods'
import { allWays, firstWay, wayName, waysFor, weighs } from '../lib/howmuch'
import { perMeasure, readNumber, showNumber, type Measure } from '../lib/measure'
import { isLiquid } from '../lib/foods'
import { fmtAmount } from '../lib/units'
import { useStore } from '../store'
import { Chip, IconButton, inputCls } from './ui'

const PARTS: [number, string][] = [[0.25, '¼'], [1 / 3, '⅓'], [0.5, '½'], [1, '1'], [2, '2'], [3, '3']]
type Of = Pick<Food, 'id' | 'name' | 'cat' | 'portion' | 'grams' | 'per' | 'milky'> & Partial<Pick<Food, 'code' | 'off' | 'fixed' | 'noSize'>>

/** How much of a food: type the exact amount in the measure they use. Under it, the same amount in every other measure. */
export default function HowMuch({ food, grams, onGrams, label = 'How much did you have?', most = 5000 }: { food: Of; grams: number; onGrams: (g: number) => void; label?: string; most?: number }) {
  const { food: state, setFood, units } = useStore()
  const w = weighs(food), list = waysFor(w), saved = state.measures[food.id], m = saved && list.includes(saved) ? saved : firstWay(food, units), per = perMeasure(w, m) ?? 1
  const [text, setText] = useState<string>() // only while they type
  const typed = text === undefined ? undefined : readNumber(text), wrong = !!text?.trim() && !typed, over = typed !== undefined && typed * per > most
  const step = food.grams >= 20 && food.grams < 1e6 ? food.grams / 2 : Math.max(1, Math.min(food.grams, 50)), all = allWays(food, grams)
  const put = (g: number) => onGrams(Math.round(Math.min(most, g) * 10) / 10)
  return (
    <div role="group" aria-label={`${label} ${food.name}`}>
      <p className="font-semibold">{label}</p>
      <div className="mt-2 flex items-center gap-2">
        <IconButton icon="minus" label={`Less ${food.name}`} disabled={grams <= step} onClick={() => { setText(undefined); put(Math.max(step, grams - step)) }} />
        <input type="text" inputMode={m === 'g' || m === 'ml' ? 'decimal' : 'text'} aria-label={`Amount of ${food.name}`} aria-invalid={wrong || over} className={`${inputCls} w-auto! min-w-0 flex-1 text-center tabular-nums`}
          value={text ?? showNumber(grams / per, m)} onFocus={(e) => e.target.select()} onChange={(e) => { setText(e.target.value); const n = readNumber(e.target.value); if (n) put(n * per) }} onBlur={() => setText(undefined)} maxLength={9} enterKeyHint="done" autoComplete="off" />
        <IconButton icon="plus" label={`More ${food.name}`} disabled={grams >= most} onClick={() => { setText(undefined); put(grams + step) }} />
      </div>
      <select aria-label={`Measure for ${food.name}`} className={`${inputCls} mt-2`} value={m} onChange={(e) => { setText(undefined); const v = e.target.value as Measure; setFood((f) => ({ ...f, measures: { ...f.measures, [food.id]: v } })) }}>
        {list.map((y) => <option key={y} value={y}>{wayName(w, y)}</option>)}
      </select>
      {wrong && <p role="status" className="mt-1 text-sm text-danger">Type a number, for example 1.5 or 1/2.</p>}
      {over && <p role="status" className="mt-1 text-sm text-danger">That is more than fits here.</p>}
      {(m === 'piece' || m === 'cup' || m === 'serving') && <div className="mt-2 flex flex-wrap gap-1.5" role="group" aria-label="Quick amounts">{PARTS.map(([n, t]) => <Chip key={t} on={Math.abs(grams / per - n) < 0.01} onClick={() => { setText(undefined); put(n * per) }} className="px-3!">{t}</Chip>)}</div>}
      {all.length > 1 && <p className="mt-2 text-xs text-muted">{all.join(' · ')}</p>}
      {w.serve && <p className="mt-1 text-xs text-muted">One serving on the label is {food.portion === '1 serving' ? '' : `${food.portion}, `}{fmtAmount(food.grams, isLiquid(food as Food) ? 'ml' : 'g', units)}.</p>}
      {!w.dens && !w.noSize && <p className="mt-1 text-xs text-muted">We do not know what a cup of this weighs, so we do not guess it.</p>}
    </div>
  )
}
