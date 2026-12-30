import { useEffect, useState, type ReactNode } from 'react'
import { libraryNow, loadLibrary, picOf, type Library, type LibShake, type Meal } from '../data/library'
import { eatDish } from '../lib/bites'
import { dishPiece } from '../lib/pieces'
import { toast } from '../lib/toast'
import { addShopping, toggleHidden, toggleLike } from '../lib/food'
import { recipeMeasures } from '../lib/measure'
import { EFFORT, containsText, effortOf, goalTip, itemText, stepText, swapText, swapsFor, toShop } from '../lib/library'
import { careFor, eatersOf, notFor, portionOf, portionText } from '../lib/family'
import { mealPrice, usd } from '../lib/prices'
import type { Profile } from '../lib/types'
import { useStore } from '../store'
import { Sheet } from './food'
import { AllergyNote } from './Allergy'
import HowMany from './HowMany'
import Icon from './Icon'
import { Badge, Button, Card, IconButton, cx } from './ui'

/** The recipe library, loaded the first time a screen asks for it. */
export function useLibrary(): Library | undefined {
  const [lib, setLib] = useState(libraryNow)
  useEffect(() => { let on = true; if (!lib) loadLibrary().then((l) => on && setLib(l)).catch(() => {}); return () => { on = false } }, [lib])
  return lib
}

type AnyDish = Meal | LibShake
/** What a card needs. `say` is the line under the name of a shake. */
type CardDish = Meal | (Pick<LibShake, 'id' | 'name' | 'kcal' | 'protein' | 'pic'> & { say?: string })
const isMeal = (d: object): d is Meal => 'mins' in d
export function Picture({ d, className }: { d: CardDish; className?: string }) {
  // until there is a picture, a small band with an icon keeps the place
  const src = picOf(d), [bad, setBad] = useState(false)
  return src && !bad
    ? <img src={src} alt="" loading="lazy" decoding="async" width={560} height={420} onError={() => setBad(true)} className={cx('aspect-[4/3] w-full object-cover', className)} />
    : <span aria-hidden className={cx('flex h-24 w-full items-center justify-center bg-surface2 text-accent/70', className)}><Icon name={isMeal(d) ? 'flame' : 'eat'} size={36} /></span>
}

/** A picture with the name. Tap it for the whole recipe, the star to keep it, the X to stop seeing it. */
export function DishCard({ d, why, hide, onOpen, onHide }: { d: CardDish; /** a reason to pick it, under the name */ why?: string; hide: boolean; onOpen: () => void; onHide?: () => void }) {
  const { food, setFood } = useStore()
  const liked = food.likes.includes(d.id), price = isMeal(d) ? mealPrice(d, food.prices) : undefined
  const corner = 'absolute top-1.5 flex size-11 items-center justify-center rounded-full bg-bg/80 backdrop-blur-sm transition active:scale-95'
  return (
    <li className="relative overflow-hidden rounded-2xl border border-line bg-surface">
      <button onClick={onOpen} className="flex h-full w-full flex-col text-left transition active:opacity-80">
        <Picture d={d} />
        <span className="block p-3"><span className="block break-words font-semibold leading-snug">{d.name}</span>{why && <span className="mt-1 block text-sm font-semibold text-accent">{why}</span>}
          <span className="mt-1 block text-sm text-muted">{isMeal(d) ? `${EFFORT[effortOf(d)].label}, ${d.mins} min` : d.say ?? (hide ? 'Shake' : '')}{!hide && <span className="block">{d.kcal.toLocaleString()} kcal, {Math.round(d.protein)} g protein</span>}{price !== undefined && <span className="block">About {usd(price)}</span>}</span></span>
      </button>
      <button aria-pressed={liked} aria-label={`Favorite ${d.name}`} onClick={() => setFood((f) => toggleLike(f, d.id))} className={cx(corner, 'left-1.5', liked ? 'text-accent' : 'text-text')}><Icon name="star" size={22} className={liked ? 'fill-current' : ''} /></button>
      {onHide && <button aria-label={`Do not show ${d.name}`} onClick={() => { setFood((f) => toggleHidden(f, d.id)); onHide() }} className={cx(corner, 'right-1.5 text-text')}><Icon name="x" size={20} /></button>}
    </li>
  )
}
export const DishGrid = ({ children, label }: { children: ReactNode; label: string }) => <ul aria-label={label} className="grid grid-cols-[repeat(auto-fill,minmax(min(100%,8.25rem),1fr))] gap-3">{children}</ul>

/** The whole recipe: what goes in, the steps, the numbers and the swaps. */
export function DishSheet({ d, p, date, hide, onClose, make, plan }: { d: AnyDish; p: Profile; date: string; hide: boolean; onClose: () => void; /** servings to cook */ make?: number; /** opened from the meal plan: ticking it fills that meal, and a day ahead has nothing to log yet */ plan?: { /** which meal of the day, for who eats along */ slot?: string; eat?: () => void } }) {
  const { units, food, setFood } = useStore(), price = mealPrice(d, food.prices)
  const meal = isMeal(d) ? d : undefined, shake = isMeal(d) ? undefined : d
  const [times, setTimes] = useState(make && meal ? make / meal.serves : 1)
  const along = plan?.slot ? eatersOf(food, date, plan.slot) : [], care = careFor(d, along, date), not = notFor(d, food.family?.people ?? [])
  const [msg, setMsg] = useState<string>(), { one, per, makes } = dishPiece(d), [ate, setAte] = useState(per) // in pieces
  const serves = (meal?.serves ?? 1) * times
  const line = (n: number) => `${Math.round((d.kcal * n) / per).toLocaleString()} kcal, ${Math.round((d.protein * n) / per)} g protein`
  const swaps: [string, string[]][] = (meal
    ? [['No dairy', meal.diet?.dairy.swaps ?? []], ['No meat', meal.diet?.veg.swaps ?? []], ['Vegan', meal.diet?.vegan.swaps ?? []]]
    : [['No dairy', shake!.dairyFree], ['Vegan', shake!.vegan]]) as [string, string[]][]
  // a swap that needs powder is left out under 18, and half a set of swaps would mislead
  const shown = (d.swapped ? [] : swaps).filter(([, l]) => l.length && swapsFor(l, p).length === l.length).filter(([, l], i, all) => !all.slice(0, i).some(([, m]) => m.join() === l.join()))
  const tip = meal && goalTip(meal, p, hide)
  return (
    <Sheet title={d.name} onClose={onClose}>
      <Picture d={d} className="rounded-3xl" />
      <div className="flex flex-wrap gap-2">
        {meal && <Badge tone="accent">{EFFORT[effortOf(meal)].label}</Badge>}{meal && <Badge>{meal.mins} min</Badge>}{meal?.cuisine && <Badge>{meal.cuisine}</Badge>}
        {!hide && <Badge>{d.kcal.toLocaleString()} kcal</Badge>}{!hide && <Badge>{Math.round(d.protein)} g protein</Badge>}{price !== undefined && <Badge>About {usd(price)}</Badge>}
        {shake?.creatine && <Badge>Creatine, optional</Badge>}{shake?.caffeine && <Badge>Has caffeine</Badge>}{!hide && meal?.added !== undefined && <Badge>{Math.round(meal.added)} g added sugar</Badge>}
      </div>
      {(!hide || price !== undefined) && <p className="text-sm text-muted">{hide ? 'The price is for one serving, and an estimate.' : 'For one serving. The numbers and the price are estimates.'}</p>}
      {d.swapped && <Card className="border-accent/60!"><h2 className="font-bold">Changed for you</h2><ul className="mt-1 list-disc space-y-1 pl-5 text-sm">{d.swapped.map((x) => <li key={x}>{x[0].toUpperCase() + x.slice(1)}</li>)}</ul><p className="mt-2 text-sm text-muted">Use these where the steps name the old one.{!hide && ' The numbers count them.'}</p></Card>}
      {along.length > 0 && <Card><h2 className="font-bold">Who gets what</h2><ul className="mt-2 space-y-1.5 text-sm"><li><b>You</b>: {portionText(food.menu?.days[date]?.[plan!.slot!]?.n ?? 1)}</li>{along.map((x) => <li key={x.id}><b>{x.name}</b>: {portionText(portionOf(x, date))}</li>)}</ul><p className="mt-2 text-sm text-muted">A place to start. Children know when they are full, so let them stop or ask for more.</p>{care.length > 0 && <ul className="mt-2 list-disc space-y-1 pl-5 text-sm">{care.map((x) => <li key={x}>{x}</li>)}</ul>}</Card>}
      {not.length > 0 && <Card tone="flat">{not.map((x) => <p key={x} className="text-sm font-semibold">{x}</p>)}</Card>}
      <Card>
        <div className="flex items-center justify-between gap-2"><h2 className="font-bold">Ingredients</h2>
          {d.items && <div className="flex items-center gap-1"><IconButton icon="minus" label="Fewer servings" disabled={times <= 0.5} onClick={() => setTimes(times <= 1 ? 0.5 : times - 1)} /><span aria-live="polite" className="text-sm font-semibold">{serves % 1 ? serves.toFixed(1) : serves} {serves === 1 ? 'serving' : 'servings'}</span><IconButton icon="plus" label="More servings" disabled={times >= 4} onClick={() => setTimes(times < 1 ? 1 : times + 1)} /></div>}
          {!d.items && meal && <span className="text-sm font-semibold">{serves} {serves === 1 ? 'serving' : 'servings'}</span>}
        </div>
        <ul className="mt-2 space-y-1.5 text-sm">{(d.items ? d.items.map((i) => ({ t: itemText(i, units, times), more: recipeMeasures(i[0], i[1] * times, i[2], i[3] * times) })) : (d.lines ?? []).map((t) => ({ t, more: [] as string[] }))).map(({ t, more }) => <li key={t} className="flex gap-2"><span aria-hidden className="text-accent">•</span><span className="min-w-0 break-words">{t}{more.length > 0 && <span className="block text-xs text-muted">{more.join(' · ')}</span>}</span></li>)}</ul>
        <p className="mt-3 text-sm text-muted">{containsText(d.contains)} Always read the label if you have an allergy.</p>
        <AllergyNote text={[d.name, ...(d.items?.map((i) => i[0]) ?? []), ...(d.lines ?? [])].join(' ; ')} tags={d.contains} />
      </Card>
      <Card><h2 className="font-bold">Steps</h2><ol className="mt-2 list-decimal space-y-2 pl-5">{d.steps.map((s) => <li key={s}>{stepText(s, units)}</li>)}</ol>{shake?.note && <p className="mt-3 text-sm text-muted">{shake.note}</p>}</Card>
      {(shown.length > 0 || tip) && <Card><h2 className="font-bold">Change it</h2>
        {tip && <p className="mt-2 text-sm">{tip}</p>}
        {shown.map(([k, l]) => <div key={k} className="mt-3 text-sm"><p className="font-semibold">{k}</p><ul className="mt-1 space-y-1 text-muted">{l.map((s) => <li key={s}>{swapText(s)}</li>)}</ul></div>)}
      </Card>}
      <p role="status" className="text-sm font-semibold empty:hidden">{msg}</p>
      {plan?.eat && <Button block icon="check" onClick={() => { plan.eat!(); toast(`${d.name} added to today.`); onClose() }}>I ate this</Button>}
      {!plan && <Card>
        <HowMany label={shake ? 'How much did you drink?' : 'How much did you eat?'} n={ate} one={one} onChange={setAte} total={hide ? undefined : line(ate)}
          about={`One whole ${one}${hide ? '' : ` is about ${line(1)}`}${makes > 1 ? `${hide ? ' is' : ', and'} ${hide ? '1 of the' : 'the recipe makes'} ${makes}${hide ? ' the recipe makes' : ''}` : hide ? ' is what the recipe makes' : ''}.`} />
        <Button block className="mt-3" icon="check" onClick={() => { setFood((f) => eatDish(f, date, d, ate / per, p)); toast(`${d.name} added to today.`); onClose() }}>{shake ? 'I drank this' : 'I ate this'}</Button>
      </Card>}
      {!plan && <div className="grid gap-2">
        <Button block variant="secondary" onClick={() => { setFood((f) => addShopping(f, toShop(d, times))); setMsg('The ingredients are on your shopping list.') }}>Add to shopping list</Button>
      </div>}
      {d.pic && <p className="text-xs text-muted">The picture was made with AI. Yours may look a little different.</p>}
    </Sheet>
  )
}
