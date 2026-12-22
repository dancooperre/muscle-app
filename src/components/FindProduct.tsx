import { useState } from 'react'
import type { Food } from '../data/foods'
import { findByName, tidyQuery, type Found } from '../lib/namesearch'
import { OffCredit } from './FoodSheet'
import { Button, Field, inputCls } from './ui'

const NOTE = { none: 'Nothing found with calories and protein. Try fewer words, such as the brand and the food.', offline: 'We could not reach Open Food Facts. Check your internet, or type the numbers from the label.', busy: 'That was a lot of searches in one minute. Wait a moment and try again.' }
/** Search a product by its name. It is only sent after a tap on Search. */
export default function FindProduct({ first = '', hide, onPick, onType }: { first?: string; hide?: boolean; onPick: (f: Food) => void; onType: (name: string) => void }) {
  const [text, setText] = useState(first), [busy, setBusy] = useState(false), [got, setGot] = useState<Found>()
  const go = async () => { setBusy(true); setGot(undefined); setGot(await findByName(text)); setBusy(false) }
  return (
    <form onSubmit={(e) => { e.preventDefault(); if (!busy && tidyQuery(text).length > 1) void go() }}>
      <Field label="Brand and name" hint={first && text === first ? 'We read this from your picture. Fix it if a word is wrong.' : undefined}><input className={inputCls} value={text} maxLength={60} enterKeyHint="search" autoComplete="off" onChange={(e) => setText(e.target.value)} /></Field>
      <Button type="submit" block className="mt-3" disabled={busy || tidyQuery(text).length < 2}>{busy ? 'Searching...' : 'Search'}</Button>
      <div role="status">
        {got?.ok === 'found' && <ul aria-label="Products found" className="mt-3 divide-y divide-line">{got.foods.map((f) => (
          <li key={f.id}><button type="button" className="min-h-14 w-full py-2 text-left" onClick={() => onPick(f)}><span className="block font-semibold">{f.name}</span>{!hide && <span className="block text-sm text-muted">{Math.round(f.per.kcal)} kcal and {Math.round(f.per.protein * 10) / 10} g protein in 100 g</span>}</button></li>))}</ul>}
        {got && got.ok !== 'found' && <p className="mt-3 text-sm font-semibold">{NOTE[got.ok]}</p>}
      </div>
      {got && <Button type="button" variant="secondary" size="sm" className="mt-3" onClick={() => onType(tidyQuery(text))}>Mine is not here. Type the label</Button>}
      <p className="mt-3 text-xs text-muted">Only the words in this box are sent, and only when you tap Search.</p>
      <OffCredit />
    </form>
  )
}
