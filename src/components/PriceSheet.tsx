import { useState } from 'react'
import type { ShopItem } from '../lib/food'
import { keyOf, listed, ownPrice, priceUnits, usd, type PriceUnit } from '../lib/prices'
import { toast } from '../lib/toast'
import { useStore } from '../store'
import { Sheet } from './food'
import { Button, Card, Chip, Field, inputCls } from './ui'

/** What this food costs at their own store. From then on every meal and list with it uses their price. */
export default function PriceSheet({ x, piece, onClose }: { x: ShopItem; /** grams of one, when we know */ piece?: number; onClose: () => void }) {
  const { food, setFood, units } = useStore(), key = keyOf(x.name), had = food.prices?.[key], all = priceUnits(x.name, x.unit, units)
  const [cost, setCost] = useState(had ? had.usd.toFixed(2) : ''), [n, setN] = useState(had ? String(had.n) : '1'), [unit, setUnit] = useState<PriceUnit>(had?.unit ?? all[0])
  const num = (t: string) => Number(t.replace(',', '.')), next = ownPrice(x.name, num(cost), num(n), unit, piece), ours = listed(key)
  const only = (t: string) => t.replace(/[^\d.,]/g, '')
  return (
    <Sheet title={x.name} onClose={onClose}>
      <form className="space-y-4" onSubmit={(e) => { e.preventDefault(); if (!next) return; setFood((f) => ({ ...f, prices: { ...f.prices, [key]: next } })); toast(`Your price for ${x.name.toLowerCase()} is saved.`); onClose() }}>
        <p className="text-sm text-muted">What does it cost at your store? Look at the tag: the price, and how much you get for it.</p>
        <Field label="Price in US dollars"><input inputMode="decimal" maxLength={7} className={inputCls} value={cost} onChange={(e) => setCost(only(e.target.value))} placeholder="3.99" /></Field>
        <Field label="For how much?"><input inputMode="decimal" maxLength={7} className={inputCls} value={n} onChange={(e) => setN(only(e.target.value))} /></Field>
        <div role="group" aria-label="Measure" className="flex flex-wrap gap-2">{all.map((u) => <Chip key={u} on={unit === u} onClick={() => setUnit(u)}>{u === 'each' ? 'pieces' : u}</Chip>)}</div>
        <Button type="submit" size="lg" block disabled={!next}>Save my price</Button>
        {had && <Button block variant="ghost" onClick={() => { setFood((f) => { const { [key]: _, ...prices } = f.prices ?? {}; return { ...f, prices } }); toast('Back to our estimate.'); onClose() }}>Use your estimate again</Button>}
      </form>
      {ours !== undefined && <Card tone="flat"><p className="text-sm text-muted">Our estimate is about {units === 'metric' ? `${usd(ours * 10)} for 1 kg` : `${usd(ours * 4.536)} for 1 lb`} of what you can eat.</p></Card>}
    </Sheet>
  )
}
