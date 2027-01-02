import { useMemo, useState } from 'react'
import { AllergyNote } from '../components/Allergy'
import Icon from '../components/Icon'
import { Button, Card, Chip, IconButton, LinkButton, Screen, cx, inputCls } from '../components/ui'
import Groceries, { planDates } from '../components/Groceries'
import { addShopping, alwaysHave, buyAgain, clearBought, putBack, setShop, shopText, stepShop, takeOff, type ShopItem } from '../lib/food'
import { useLibrary } from '../components/Dish'
import SendList from '../components/SendList'
import PriceSheet from '../components/PriceSheet'
import { KrogerAdd, KrogerPick, KrogerTotal, useKrogerPrices } from '../components/KrogerPrices'
import { cents, chosen, lineCost, whereText } from '../lib/kroger'
import { AT_HOME, pieceGrams } from '../lib/menu'
import { keyOf, ownText, shopPrice, usd } from '../lib/prices'
import { menuOf } from '../lib/menu'
import { ymd } from '../lib/week'
import { isComplete, useStore } from '../store'

export default function Shopping() {
  const { food, setFood, units, profile } = useStore()
  const [edit, setEdit] = useState(false), [off, setOff] = useState<{ was: ShopItem[]; text: string; one?: string }>()
  const drop = (l: ShopItem[], text: string) => { setOff({ was: l, text, one: l.length === 1 ? l[0].name : undefined }); setFood((f) => l.reduce((x, y) => takeOff(x, y.id), f)) }
  const [text, setText] = useState(''), [pricing, setPricing] = useState<ShopItem>(), lib = useLibrary()
  const one = useMemo(() => (lib ? pieceGrams(lib.meals) : undefined), [lib]), gramsOne = (x: ShopItem) => one?.get(x.name.toLowerCase()), priceOf = (x: ShopItem) => shopPrice(x, food.prices, gramsOne(x))
  // to buy first, then what most kitchens have, then what is in the basket
  const rank = (x: ShopItem) => (x.done ? 2 : x.plan && AT_HOME.test(x.name) ? 1 : 0)
  const list = food.shopping.filter((x) => !x.gone).sort((a, b) => rank(a) - rank(b))
  // what they still have to buy. Things most kitchens have are left out
  const buy = list.filter((x) => rank(x) === 0), known = buy.flatMap((x) => priceOf(x) ?? []), sum = known.reduce((a, x) => a + x, 0)
  const live = useKrogerPrices(buy, gramsOne), [atKroger, setAtKroger] = useState<ShopItem>(), lineOf = (x: ShopItem) => live?.lines.find((l) => l.id === x.id)
  return (
    <Screen title="Shopping list" action={<LinkButton to="/eat?part=meals" size="sm" icon="back">Eat</LinkButton>}>
      <form className="flex gap-2" onSubmit={(e) => { e.preventDefault(); setFood((f) => addShopping(f, [{ name: text }])); setText('') }}>
        <input aria-label="Add to the list" placeholder="Add anything" maxLength={60} value={text} onChange={(e) => setText(e.target.value)} className={inputCls} /><Button type="submit" disabled={!text.trim()}>Add</Button>
      </form>
      <KrogerAdd text={text} onAdded={() => setText('')} />
      <KrogerTotal live={live} />
      {!live && known.length > 0 && <Card tone="flat"><p className="font-bold">About {usd(sum)} to buy</p><p className="mt-1 text-sm text-muted">An estimate for what you need{known.length < buy.length && `, without ${buy.length - known.length} ${buy.length - known.length === 1 ? 'thing' : 'things'} we have no price for`}. Stores sell whole packs, so you may pay more. Tap a price to type what your store asks.</p></Card>}
      {off && <div role="status" className="rounded-2xl bg-surface2 px-3 py-2 text-sm"><p className="break-words py-1">{off.text}</p><div className="flex flex-wrap gap-2"><Button size="sm" variant="secondary" onClick={() => { setFood((f) => putBack(f, off.was)); setOff(undefined) }}>Undo</Button>{off.one && <Button size="sm" variant="ghost" onClick={() => { setFood((f) => alwaysHave(f, off.one!)); setOff(undefined) }}>I always have it at home</Button>}</div></div>}
      {!!food.bought?.length && !food.shopping.some((x) => x.done) && <Button block variant="secondary" onClick={() => setFood(buyAgain)}>Add what I bought last time ({food.bought.length})</Button>}
      {list.length > 0 && <div className="flex justify-end"><Button size="sm" variant="ghost" icon={edit ? 'check' : 'edit'} aria-pressed={edit} onClick={() => setEdit(!edit)}>{edit ? 'Done changing' : 'Change amounts'}</Button></div>}
      <Card className="py-2!">
        {list.length === 0 ? <p className="py-3 text-sm text-muted">Nothing yet. Make a meal plan and the list fills itself, or type something above.</p> : (
          <ul className="divide-y divide-line">
            {list.map((x, k) => (
              <li key={x.id}>
                {rank(x) === 1 && (k === 0 || rank(list[k - 1]) < 1) && <div className="flex flex-wrap items-center justify-between gap-x-2 pt-3"><p className="text-xs font-semibold uppercase tracking-widest text-muted">You may have these at home</p><Button size="sm" variant="ghost" onClick={() => drop(list.filter((y) => rank(y) === 1), 'You have those at home, so they are off your list.')}>I have all of these</Button></div>}
                <div className="flex items-center gap-1">
                <button role="checkbox" aria-checked={!!x.done} className="flex min-h-14 min-w-0 flex-1 items-center gap-3 text-left" onClick={() => setFood((f) => ({ ...f, shopping: f.shopping.map((y) => (y.id === x.id ? { ...y, done: !y.done } : y)) }))}>
                  <span className={cx('flex size-7 shrink-0 items-center justify-center rounded-lg border-2', x.done ? 'border-accent bg-accent text-accent-ink' : 'border-line bg-surface2')}>{x.done && <Icon name="check" size={16} />}</span>
                  <span className={cx('min-w-0 break-words font-semibold', x.done && 'text-muted line-through')}>{x.name}{shopText(x, units) && <span className="block text-sm font-normal text-muted">{shopText(x, units)}</span>}{!x.done && lineOf(x) && chosen(lineOf(x)!)?.aisle && <span className="block text-sm font-normal text-muted">{whereText(chosen(lineOf(x)!)!.aisle!)}</span>}{!x.done && <AllergyNote text={x.name} />}</span>
                </button>
                {!x.done && lineOf(x) ? <button onClick={() => setAtKroger(x)} aria-label={`${lineCost(lineOf(x)!) === undefined ? 'Find' : `${cents(lineCost(lineOf(x)!)!)} at Kroger for`} ${x.name}. See the products`} className="min-h-11 min-w-14 shrink-0 rounded-xl px-1 text-right text-sm font-semibold tabular-nums text-accent">{lineCost(lineOf(x)!) === undefined ? 'Find it' : cents(lineCost(lineOf(x)!)!)}<span className="block text-xs font-normal text-muted">{chosen(lineOf(x)!) && lineOf(x)!.n > 1 ? `Buy ${lineOf(x)!.n}` : 'Kroger'}</span></button> : !x.done && <PriceButton x={x} n={priceOf(x)} own={food.prices?.[keyOf(x.name)] && ownText(food.prices[keyOf(x.name)])} onClick={() => setPricing(x)} />}
                <button aria-label={`Remove ${x.name}`} className="flex size-11 items-center justify-center text-muted" onClick={() => drop([x], `${x.name} is off your list.`)}><Icon name="x" size={18} /></button>
                </div>
                {edit && !x.done && <div role="group" aria-label={`How much ${x.name}`} className="flex items-center gap-2 pb-2 pl-10"><IconButton icon="minus" label={`Less ${x.name}`} disabled={stepShop(x, false) >= (x.amount ?? 1)} onClick={() => setFood((f) => setShop(f, x.id, stepShop(x, false)))} /><span aria-live="polite" className="min-w-0 flex-1 text-center text-sm font-semibold">{shopText(x, units) ?? '1'}</span><IconButton icon="plus" label={`More ${x.name}`} onClick={() => setFood((f) => setShop(f, x.id, stepShop(x, true)))} /></div>}
              </li>
            ))}
          </ul>
        )}
      </Card>
      <SendList buy={buy} home={list.filter((x) => rank(x) === 1)} />
      <LinkButton to="/ahead" block>Meal plan</LinkButton>
      {list.some((x) => x.done) && <Button variant="secondary" block onClick={() => { setOff(undefined); setFood(clearBought) }}>Clear what I bought</Button>}
      {isComplete(profile) && <Groceries list p={profile} dates={planDates(menuOf(food), ymd(new Date()))} onDone={() => setOff(undefined)} />}
      {!!food.pantry?.length && <Card><h2 className="font-bold">Always at home</h2><p className="mt-1 text-sm text-muted">Your meal plan does not put these on the list. Tap one when you run out.</p><div className="mt-3 flex flex-wrap gap-2">{food.pantry.map((x) => <Chip key={x} on aria-label={`Buy ${x} again`} onClick={() => setFood((f) => addShopping({ ...f, pantry: f.pantry?.filter((y) => y !== x) }, [{ name: x }]))}>{x}</Chip>)}</div></Card>}
      {atKroger && lineOf(atKroger) && <KrogerPick line={lineOf(atKroger)!} onClose={() => setAtKroger(undefined)} />}
      {pricing && <PriceSheet x={pricing} piece={gramsOne(pricing)} onClose={() => setPricing(undefined)} />}
    </Screen>
  )
}
/** The price of one line. Theirs says so, ours is an estimate. */
const PriceButton = ({ x, n, own, onClick }: { x: ShopItem; n?: number; own?: string; onClick: () => void }) => (
  <button onClick={onClick} aria-label={`${n === undefined ? 'Add a price' : `About ${usd(n)}`} for ${x.name}. ${own ? `Your price: ${own}` : 'Type what your store asks'}`} className="min-h-11 min-w-14 shrink-0 rounded-xl px-1 text-right text-sm font-semibold tabular-nums text-accent underline-offset-2">{n === undefined ? 'Price?' : usd(n)}{own && <span className="block text-xs font-normal text-muted">my price</span>}</button>
)
