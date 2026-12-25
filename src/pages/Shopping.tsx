import { useMemo, useState } from 'react'
import { AllergyNote } from '../components/Allergy'
import Icon from '../components/Icon'
import { Button, Card, LinkButton, Screen, cx, inputCls } from '../components/ui'
import { addShopping, shopText, type ShopItem } from '../lib/food'
import { useLibrary } from '../components/Dish'
import SendList from '../components/SendList'
import PriceSheet from '../components/PriceSheet'
import { AT_HOME, pieceGrams } from '../lib/menu'
import { keyOf, ownText, shopPrice, usd } from '../lib/prices'
import { useStore } from '../store'

export default function Shopping() {
  const { food, setFood, units } = useStore()
  const [text, setText] = useState(''), [pricing, setPricing] = useState<ShopItem>(), lib = useLibrary()
  const one = useMemo(() => (lib ? pieceGrams(lib.meals) : undefined), [lib]), gramsOne = (x: ShopItem) => one?.get(x.name.toLowerCase()), priceOf = (x: ShopItem) => shopPrice(x, food.prices, gramsOne(x))
  // to buy first, then what most kitchens have, then what is in the basket
  const rank = (x: ShopItem) => (x.done ? 2 : x.plan && AT_HOME.test(x.name) ? 1 : 0)
  const list = food.shopping.filter((x) => !x.gone).sort((a, b) => rank(a) - rank(b))
  // what they still have to buy. Things most kitchens have are left out
  const buy = list.filter((x) => rank(x) === 0), known = buy.flatMap((x) => priceOf(x) ?? []), sum = known.reduce((a, x) => a + x, 0)
  return (
    <Screen title="Shopping list" action={<LinkButton to="/eat" size="sm" icon="back">Eat</LinkButton>}>
      <form className="flex gap-2" onSubmit={(e) => { e.preventDefault(); setFood((f) => addShopping(f, [{ name: text }])); setText('') }}>
        <input aria-label="Add to the list" placeholder="Add anything" maxLength={60} value={text} onChange={(e) => setText(e.target.value)} className={inputCls} /><Button type="submit" disabled={!text.trim()}>Add</Button>
      </form>
      {known.length > 0 && <Card tone="flat"><p className="font-bold">About {usd(sum)} to buy</p><p className="mt-1 text-sm text-muted">An estimate for what you need{known.length < buy.length && `, without ${buy.length - known.length} ${buy.length - known.length === 1 ? 'thing' : 'things'} we have no price for`}. Stores sell whole packs, so you may pay more. Tap a price to type what your store asks.</p></Card>}
      <Card className="py-2!">
        {list.length === 0 ? <p className="py-3 text-sm text-muted">Nothing yet. Make a meal plan and the list fills itself, or type something above.</p> : (
          <ul className="divide-y divide-line">
            {list.map((x, k) => (
              <li key={x.id}>
                {rank(x) === 1 && (k === 0 || rank(list[k - 1]) < 1) && <p className="pt-4 text-xs font-semibold uppercase tracking-widest text-muted">You may have these at home</p>}
                <div className="flex items-center gap-1">
                <button role="checkbox" aria-checked={!!x.done} className="flex min-h-14 min-w-0 flex-1 items-center gap-3 text-left" onClick={() => setFood((f) => ({ ...f, shopping: f.shopping.map((y) => (y.id === x.id ? { ...y, done: !y.done } : y)) }))}>
                  <span className={cx('flex size-7 shrink-0 items-center justify-center rounded-lg border-2', x.done ? 'border-accent bg-accent text-accent-ink' : 'border-line bg-surface2')}>{x.done && <Icon name="check" size={16} />}</span>
                  <span className={cx('min-w-0 break-words font-semibold', x.done && 'text-muted line-through')}>{x.name}{shopText(x, units) && <span className="block text-sm font-normal text-muted">{shopText(x, units)}</span>}{!x.done && <AllergyNote text={x.name} />}</span>
                </button>
                {!x.done && <PriceButton x={x} n={priceOf(x)} own={food.prices?.[keyOf(x.name)] && ownText(food.prices[keyOf(x.name)])} onClick={() => setPricing(x)} />}
                <button aria-label={`Remove ${x.name}`} className="flex size-11 items-center justify-center text-muted" onClick={() => setFood((f) => ({ ...f, shopping: x.plan ? f.shopping.map((y) => (y.id === x.id ? { ...y, gone: true as const } : y)) : f.shopping.filter((y) => y.id !== x.id) }))}><Icon name="x" size={18} /></button>
                </div>
              </li>
            ))}
          </ul>
        )}
      </Card>
      <SendList buy={buy} home={list.filter((x) => rank(x) === 1)} />
      <LinkButton to="/ahead" block>Meal plan</LinkButton>
      {list.some((x) => x.done) && <Button variant="secondary" block onClick={() => setFood((f) => ({ ...f, shopping: f.shopping.flatMap((x) => (!x.done ? [x] : x.plan ? [{ ...x, gone: true as const }] : [])) }))}>Clear what I bought</Button>}
      {pricing && <PriceSheet x={pricing} piece={gramsOne(pricing)} onClose={() => setPricing(undefined)} />}
    </Screen>
  )
}
/** The price of one line. Theirs says so, ours is an estimate. */
const PriceButton = ({ x, n, own, onClick }: { x: ShopItem; n?: number; own?: string; onClick: () => void }) => (
  <button onClick={onClick} aria-label={`${n === undefined ? 'Add a price' : `About ${usd(n)}`} for ${x.name}. ${own ? `Your price: ${own}` : 'Type what your store asks'}`} className="min-h-11 min-w-14 shrink-0 rounded-xl px-1 text-right text-sm font-semibold tabular-nums text-accent underline-offset-2">{n === undefined ? 'Price?' : usd(n)}{own && <span className="block text-xs font-normal text-muted">my price</span>}</button>
)
