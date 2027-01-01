import { useEffect, useMemo, useState } from 'react'
import { addShopping, type FoodState, type ShopItem } from '../lib/food'
import { against, cents, chosen, eatersFor, keepPick, krogerOn, lineCost, lineFor, seeProducts, walk, whereText, wordFor, type Line, type Product, type Shop } from '../lib/kroger'
import { setHome } from '../lib/homestore'
import { mapLink, siteLink, storeNamed } from '../lib/findstore'
import { STORES } from '../data/stores'
import { toast } from '../lib/toast'
import { useStore } from '../store'
import { Sheet } from './food'
import { KrogerSearch, PickStore, Products, useProducts } from './KrogerBits'
import StoreFinder from './StoreFinder'
import Icon from './Icon'
import { Button, Card, Chip, cx } from './ui'

/** Their Kroger, when that is where they shop and prices may show by themselves. */
const storeOf = (f: FoodState): Shop | undefined => (krogerOn() && !f.kroger?.quiet && (f.store ?? 'kroger') === 'kroger' ? f.kroger?.store : undefined)
export interface Live { store: Shop; lines: Line[]; /** still looking */ busy: boolean; failed: number; again: () => void }

/** The whole list with Kroger's prices, looked up by itself when the list opens or changes. */
export function useKrogerPrices(buy: ShopItem[], gramsOne: (x: ShopItem) => number | undefined): Live | undefined {
  const { food, profile } = useStore(), k = food.kroger, store = storeOf(food), mode = k?.mode ?? 'PICKUP', id = store?.id
  const all = useMemo(() => eatersFor(profile, food), [profile, food])
  const [got, setGot] = useState<{ at: string; by: Record<string, Product[] | null> }>({ at: '', by: {} }), at = `${id}|${mode}`, by = got.at === at ? got.by : {}
  const want = id ? [...new Set(buy.map((x) => wordFor(k, x.name)).filter((w) => !(w in by)))].sort().join('\n') : ''
  useEffect(() => {
    if (!id || !want) return
    let on = true
    const words = want.split('\n')
    void seeProducts(words, id, mode).then((found) => { if (on) setGot((g) => ({ at, by: { ...(g.at === at ? g.by : {}), ...Object.fromEntries(words.map((w, i) => [w, found[i]])) } })) })
    return () => { on = false }
  }, [id, mode, at, want])
  if (!store) return undefined
  const ready = buy.filter((x) => wordFor(k, x.name) in by)
  return {
    store, busy: !!want, failed: ready.filter((x) => by[wordFor(k, x.name)] === null).length,
    lines: ready.filter((x) => by[wordFor(k, x.name)]).map((x) => lineFor(x, by[wordFor(k, x.name)], all, k, gramsOne(x))),
    again: () => setGot((g) => ({ ...g, by: Object.fromEntries(Object.entries(g.by).filter(([, v]) => v)) })),
  }
}

const DELIVERY = new Set(['instacart', 'doordash', 'ubereats'])
const Out = ({ href, children }: { href: string; children: string }) => <a href={href} target="_blank" rel="noopener noreferrer" className="inline-flex min-h-11 items-center gap-1.5 rounded-2xl border border-line bg-surface2 px-4 text-sm font-semibold">{children}<Icon name="chevron" size={16} /></a>

/** Where they shop, and what the list costs there. */
export function KrogerTotal({ live }: { live?: Live }) {
  const { food, setFood } = useStore(), [open, setOpen] = useState<'' | 'home' | 'pick' | 'walk'>(''), k = food.kroger, home = food.store ?? (k?.store ? 'kroger' : undefined), mine = storeNamed(home), name = mine?.name, [typing, setTyping] = useState(false)
  if (!krogerOn()) return null
  const loud = (f: FoodState): FoodState => { const { quiet: _, ...rest } = f.kroger ?? {}; return { ...f, kroger: rest } }
  // a store of the family they typed can be another one than the Kroger we know, so that asks which one
  const choose = (id: string, ask = false) => { setFood((f) => (id === 'kroger' ? loud(setHome(f, id)) : setHome(f, id))); setTyping(false); setOpen(id === 'kroger' && (ask || !k?.store) ? 'pick' : '') }
  const ask = <>
    <p className="text-sm text-muted">Your prices follow this store. You can change it any time.</p>
    <div role="group" aria-label="Stores" className="mt-3 flex flex-wrap gap-2">{[...STORES].sort((a, b) => Number(b.id === 'kroger') - Number(a.id === 'kroger')).map((s) => <Chip key={s.id} on={s.id === home} onClick={() => choose(s.id)}>{s.id === 'kroger' ? 'Kroger (recommended)' : s.name}</Chip>)}{mine && !STORES.includes(mine as never) && <Chip on onClick={() => choose(mine.id)}>{mine.name}</Chip>}<Chip on={typing} onClick={() => setTyping(!typing)}>Another store</Chip></div>
    {typing && <StoreFinder onPick={(f) => choose(f.kind === 'kroger' ? 'kroger' : f.id, true)} />}
    <p className="mt-3 text-sm text-muted">Kroger shares its prices and aisles with apps, so those show by themselves. That also counts for Ralphs, Fred Meyer, King Soopers, Smith's and the rest of the family. For other stores you see our estimates, and you can type their prices.</p>
  </>
  if (open === 'pick') return <Sheet title="Which Kroger?" onClose={() => setOpen('')}><PickStore now={k?.store} onPick={(store) => { setFood((f) => ({ ...loud(f), kroger: { ...loud(f).kroger, store } })); setOpen('') }} /></Sheet>
  if (open === 'home') return <Sheet title="Where do you shop most?" onClose={() => setOpen('')}><Card>{ask}</Card></Sheet>
  if (open === 'walk' && live) return <Walk live={live} onClose={() => setOpen('')} />
  if (!home) return <Card><h2 className="text-lg font-bold leading-snug">Where do you shop most?</h2>{ask}</Card>
  const change = <Button size="sm" variant="ghost" onClick={() => setOpen('home')}>Shop somewhere else</Button>
  if (home !== 'kroger') return <Card tone="flat"><p className="font-bold">Your store: {name ?? 'another store'}</p><p className="mt-1 text-sm text-muted">{name ?? 'This store'} does not share its prices with us, so you see estimates. Tap a price to type what it costs there, and we keep it for this store. For the aisle, look in the store's own app.</p><div className="mt-2 flex flex-wrap gap-2">{name && <><Out href={mine?.url ?? siteLink(name)}>{mine?.url ? `Open ${name}` : 'Look for its website'}</Out>{!DELIVERY.has(home) && <Out href={mapLink(name)}>Find it near me</Out>}</>}{change}</div></Card>
  if (!live) return <Card tone="flat"><p className="font-bold">See the real prices at your Kroger</p><p className="mt-1 text-sm text-muted">Prices are different in every store, so pick yours. Only the names of the foods and your store are sent.</p><div className="mt-2 flex flex-wrap gap-2"><Button size="sm" variant="secondary" onClick={() => (k?.store ? setFood(loud) : setOpen('pick'))}>{k?.store ? 'Show Kroger prices' : 'Find my store'}</Button>{change}</div></Card>
  const costs = live.lines.flatMap((l) => lineCost(l) ?? []), none = live.lines.length - costs.length
  return (
    <Card tone="flat">
      <p role="status" className="font-bold">{costs.length ? `${cents(costs.reduce((a, x) => a + x, 0))} at ${live.store.name}` : live.busy ? `Looking up prices at ${live.store.name}...` : `No prices from ${live.store.name} yet`}{costs.length > 0 && live.busy && ', still looking...'}</p>
      <p className="mt-1 text-sm text-muted">{costs.length > 0 && 'Whole packs, before tax and fees. '}{none > 0 && `${none} ${none === 1 ? 'thing has' : 'things have'} no price, so tap "Find it". `}Tap a price to see other products.</p>
      {live.failed > 0 && <p role="alert" className="mt-1 text-sm font-semibold">Kroger did not answer for {live.failed} {live.failed === 1 ? 'thing' : 'things'}.</p>}
      {live.lines.length > 0 && !live.busy && <Button block className="mt-3" onClick={() => setOpen('walk')}>I am in the store: show the aisles</Button>}
      <div className="mt-2 flex flex-wrap gap-2">{live.failed > 0 && <Button size="sm" variant="secondary" onClick={live.again}>Try again</Button>}<Button size="sm" variant="secondary" onClick={() => setOpen('pick')}>Another Kroger</Button>{change}<Button size="sm" variant="ghost" onClick={() => setFood((f) => ({ ...f, kroger: { ...f.kroger, quiet: true } }))}>Hide Kroger prices</Button></div>
    </Card>
  )
}

/** In the store: the whole list by aisle, with a strip of the aisles to go to. Ticked things stay until they close it. */
function Walk({ live, onClose }: { live: Live; onClose: () => void }) {
  const { food, setFood } = useStore(), [lines] = useState(live.lines), stops = walk(lines), isDone = (l: Line) => !!food.shopping.find((x) => x.id === l.id)?.done, left = lines.filter((l) => !isDone(l)).length, next = stops.find((g) => g.lines.some((l) => !isDone(l)))
  const last = Math.max(0, ...stops.map((g) => g.n ?? 0)), numbered = Array.from({ length: last }, (_, i) => i + 1), at = (g: { name: string }) => `stop-${g.name.replace(/\W+/g, '-') || 'none'}`
  const go = (g: { name: string }) => document.getElementById(at(g))?.scrollIntoView({ block: 'start' }), names = stops.filter((g) => g.name && !g.n)
  return <Sheet title={live.store.name} onClose={onClose}>
    <p role="status" className="font-semibold">{left ? `${left} of ${lines.length} left.${next?.name ? ` Go to: ${next.name}` : ''}` : 'You have everything.'}</p>
    {(last > 0 || names.length > 0) && <Card>
      <h2 className="font-bold">Where your things are</h2>
      {last > 0 && <div className="mt-3 flex gap-1.5 overflow-x-auto pb-2">{numbered.map((n) => { const g = stops.find((x) => x.n === n), open = g?.lines.filter((l) => !isDone(l)).length ?? 0
        return g ? <button key={n} aria-label={`${g.name}, ${open} left`} onClick={() => go(g)} className={cx('flex h-24 w-11 shrink-0 flex-col items-center justify-between rounded-lg border-2 py-2 text-sm font-bold', open ? 'border-accent bg-accent text-accent-ink' : 'border-line bg-surface2 text-muted')}><span>{n}</span>{open ? <span className="text-xs">{open} {open === 1 ? 'item' : 'items'}</span> : <Icon name="check" size={16} />}</button>
          : <span key={n} aria-hidden className="flex h-24 w-7 shrink-0 justify-center rounded-lg bg-surface2 pt-2 text-xs text-muted">{n}</span> })}</div>}
      {names.length > 0 && <div className="mt-2 flex flex-wrap gap-2">{names.map((g) => <Chip key={g.name} on={g.lines.some((l) => !isDone(l))} onClick={() => go(g)}>{g.name}</Chip>)}</div>}
      <p className="mt-2 text-sm text-muted">Drawn from Kroger's aisle numbers. It is not the real floor plan, and stores move things.</p>
    </Card>}
    {stops.map((g) => <Card key={g.name} className="py-2!"><section id={at(g)} aria-label={g.name || 'No aisle known'} className="scroll-mt-4">
      <h2 className="pt-2 text-lg font-bold">{g.name || 'Kroger does not say where'}</h2>
      <ul className="divide-y divide-line">{g.lines.map((l) => { const x = chosen(l), done = isDone(l), c = lineCost(l); return <li key={l.id}><button role="checkbox" aria-checked={done} className="flex min-h-14 w-full items-center gap-3 py-2 text-left" onClick={() => setFood((f) => ({ ...f, shopping: f.shopping.map((y) => (y.id === l.id ? { ...y, done: !y.done } : y)) }))}>
        <span className={cx('flex size-7 shrink-0 items-center justify-center rounded-lg border-2', done ? 'border-accent bg-accent text-accent-ink' : 'border-line bg-surface2')}>{done && <Icon name="check" size={16} />}</span>
        <span className={cx('min-w-0 flex-1 break-words font-semibold', done && 'text-muted line-through')}>{l.name}{x && <span className="block text-sm font-normal text-muted">{x.name}{x.size && `, ${x.size}`}{l.n > 1 && `, buy ${l.n}`}</span>}{x?.aisle && (x.aisle.side || x.aisle.bay) && <span className="block text-sm font-normal text-muted">{whereText(x.aisle)}</span>}</span>
        {c !== undefined && <span className="shrink-0 text-sm font-semibold tabular-nums">{cents(c)}</span>}
      </button></li> })}</ul>
    </section></Card>)}
  </Sheet>
}

/** While they type in "Add anything": what Kroger has, with prices. A tap puts that product on the list. */
export function KrogerAdd({ text, onAdded }: { text: string; onAdded: () => void }) {
  const { food, setFood, profile } = useStore(), k = food.kroger, store = storeOf(food), found = useProducts(text, store, k?.mode ?? 'PICKUP'), all = useMemo(() => eatersFor(profile, food), [profile, food])
  if (!store || text.trim().length < 3) return null
  return (
    <Card className="py-2!">
      {found === undefined ? <p role="status" className="py-2 text-sm font-semibold">Looking at {store.name}...</p> : !found?.length ? <p role="status" className="py-2 text-sm text-muted">{found ? `${store.name} has nothing by that name.` : 'Kroger did not answer.'} You can still add it to your list.</p>
        : <Products found={found.slice(0, 5)} bad={(x) => against(x, all)} onTake={(x) => { const name = x.name.slice(0, 60).trim(); setFood((f) => keepPick(addShopping(f, [{ name }]), name, x.upc, text)); toast(`${name} is on your list.`); onAdded() }} />}
    </Card>
  )
}

/** Other products for one thing on the list. The one they take stays for next time. */
export function KrogerPick({ line, onClose }: { line: Line; onClose: () => void }) {
  const { food, setFood, profile } = useStore(), k = food.kroger, all = useMemo(() => eatersFor(profile, food), [profile, food])
  if (!k?.store) return null
  return <Sheet title={line.name} onClose={onClose}>
    <KrogerSearch word={line.word} first={line.found} store={k.store} mode={k.mode ?? 'PICKUP'} now={chosen(line)?.upc} bad={(x) => against(x, all)} onTake={(x, found, word) => {
      setFood((f) => keepPick(f, line.name, x.upc, found === line.found ? undefined : word))
      toast(`${x.name} is your pick.`); onClose()
    }} />
  </Sheet>
}
