import { useEffect, useState } from 'react'
import { cents, costs, findStores, seeProducts, whereText, type Mode, type Product, type Shop } from '../lib/kroger'
import Icon from './Icon'
import { Button, Card, Field, cx, inputCls } from './ui'

export const Price = ({ x }: { x: Product }) => (costs(x) === undefined ? <span className="text-sm text-muted">No price</span> : <span className="tabular-nums">{cents(costs(x)!)}{x.promo && <span className="ml-1 text-sm font-normal text-muted line-through"><span className="sr-only">was </span>{cents(x.price!)}</span>}</span>)
export const Picture = ({ x }: { x?: Product }) => (x?.img ? <img src={x.img} alt="" loading="lazy" referrerPolicy="no-referrer" className="size-14 shrink-0 rounded-xl bg-white object-contain" /> : <span className="flex size-14 shrink-0 items-center justify-center rounded-xl bg-surface2 text-muted"><Icon name="eat" size={20} /></span>)
export const Bad = ({ list }: { list: string[] }) => (list.length ? <span className="block text-sm font-semibold text-danger">May have {list.join(', ')}. Check the label.</span> : null)

/** Their Kroger store, found by ZIP code. */
export function PickStore({ now, onPick, onBack }: { now?: Shop; onPick: (s: Shop) => void; onBack?: () => void }) {
  const [zip, setZip] = useState(''), [list, setList] = useState<Shop[]>(), [state, setState] = useState<'' | 'busy' | 'failed'>('')
  const look = async () => { setState('busy'); const l = await findStores(zip); setList(l); setState(l ? '' : 'failed') }
  return (
    <Card>
      <h2 className="text-lg font-bold">Which store?</h2>
      <p className="mt-1 text-sm text-muted">Type your ZIP code. Ralphs, Fred Meyer, King Soopers, Smith's and other stores of the Kroger family count too. From then on we look up your shopping list there, so you see the prices.</p>
      <form className="mt-3 flex items-end gap-2" onSubmit={(e) => { e.preventDefault(); void look() }}>
        <div className="min-w-0 flex-1"><Field label="ZIP code"><input inputMode="numeric" autoComplete="postal-code" maxLength={5} className={inputCls} value={zip} onChange={(e) => setZip(e.target.value.replace(/\D/g, ''))} /></Field></div>
        <Button type="submit" disabled={zip.length !== 5 || state === 'busy'}>{state === 'busy' ? 'Looking' : 'Find'}</Button>
      </form>
      {state === 'failed' && <p role="alert" className="mt-3 text-sm font-semibold">Kroger did not answer. Check your internet and try again.</p>}
      {list && (list.length ? <ul aria-label="Stores near you" className="mt-3 divide-y divide-line">{list.map((s) => <li key={s.id}><button className="flex min-h-14 w-full items-center justify-between gap-2 py-2 text-left" onClick={() => onPick(s)}><span className="min-w-0"><span className="block break-words font-semibold">{s.name}</span><span className="block text-sm text-muted">{s.address}</span></span><Icon name={s.id === now?.id ? 'check' : 'chevron'} size={18} className="shrink-0" /></button></li>)}</ul>
        : <><p className="mt-3 text-sm font-semibold">There is no Kroger store within 25 miles. You can still share your list or open another store.</p></>)}
      {onBack && <Button block variant="ghost" className="mt-2" onClick={onBack}>Keep {now?.name}</Button>}
    </Card>
  )
}

/** Products for some words, looked up by themselves a moment after the last letter. `undefined` while it looks. */
export function useProducts(text: string, store: Shop | undefined, mode: Mode, first?: { word: string; found: Product[] | null }): Product[] | null | undefined {
  const word = text.trim().toLowerCase(), [got, setGot] = useState(first)
  useEffect(() => {
    if (!store || word.length < 3 || got?.word === word) return
    let on = true
    const t = setTimeout(() => void seeProducts([word], store.id, mode).then(([found]) => { if (on) setGot({ word, found }) }), 500)
    return () => { on = false; clearTimeout(t) }
  }, [word, store, mode, got])
  return got?.word === word ? got.found : undefined
}
export function Products({ found, now, bad, onTake }: { found: readonly Product[]; now?: string; bad: (x: Product) => string[]; onTake: (x: Product) => void }) {
  return <ul aria-label="Products" className="divide-y divide-line">{found.map((x) => <li key={x.upc}><button type="button" aria-current={x.upc === now || undefined} className={cx('flex min-h-16 w-full items-center gap-3 py-2 text-left')} onClick={() => onTake(x)}><Picture x={x} /><span className="min-w-0 flex-1"><span className="block break-words font-semibold">{x.name}</span><span className="block text-sm"><Price x={x} />{x.size && <span className="ml-2 text-muted">{x.size}</span>}</span>{x.aisle && <span className="block text-sm text-muted">{whereText(x.aisle)}</span>}{x.out && <span className="block text-sm font-semibold">Out of stock right now</span>}<Bad list={bad(x)} /></span>{x.upc === now && <Icon name="check" size={18} className="shrink-0 text-accent" />}</button></li>)}</ul>
}
/** Search at Kroger in their own words. */
export function KrogerSearch({ word, first, store, mode, now, bad, onTake }: { word: string; first: Product[] | null; store: Shop; mode: Mode; now?: string; bad: (x: Product) => string[]; onTake: (x: Product, found: Product[], word: string) => void }) {
  const [text, setText] = useState(word), found = useProducts(text, store, mode, first ? { word: word.trim().toLowerCase(), found: first } : undefined)
  return <>
    <input type="search" aria-label="Search at Kroger" maxLength={60} className={inputCls} value={text} onChange={(e) => setText(e.target.value)} />
    {text.trim().length < 3 ? <p className="text-sm text-muted">Type at least 3 letters.</p> : found === undefined ? <p role="status" className="font-semibold">Looking...</p> : found === null ? <p role="alert" className="font-semibold">Kroger did not answer. Change the words to try again.</p> : !found.length ? <p role="status" className="font-semibold">Nothing found. Try fewer or other words.</p> : <Products found={found} now={now} bad={bad} onTake={(x) => onTake(x, found, text)} />}
  </>
}
