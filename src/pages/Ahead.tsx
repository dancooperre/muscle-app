import { useState } from 'react'
import { Navigate, useNavigate, useSearchParams } from 'react-router-dom'
import { AllergyAsk } from '../components/Allergy'
import FamilyCard from '../components/FamilyCard'
import { DishSheet } from '../components/Dish'
import Icon from '../components/Icon'
import Groceries from '../components/Groceries'
import FoodCost from '../components/FoodCost'
import PickDish from '../components/PickDish'
import TasteAsk from '../components/TasteAsk'
import { Button, Card, Chip, LinkButton, Screen, Segmented, Why } from '../components/ui'
import { listed } from '../lib/allergens'
import { plantsIn } from '../lib/bites'
import { dayOf, mealNames, unplan, type FoodState, type Meal as Slot } from '../lib/food'
import { eatersOf } from '../lib/family'
import { mealFor } from '../lib/library'
import { COOK, KITCHEN, kitchenOf, clearChosen, eatPick, fillMenu, fitLimit, flows, followed, hasMenu, isBigDay, menuDates, menuOf, pickOf, portionFor, sameDish, servingsText, setFollow, setPick, tidy, timeOn, toCook, type CookTime, type Kitchen, type Menu, type MenuPick, type PlanDay } from '../lib/menu'
import { DEFAULT_REMIND, mealTimes } from '../lib/reminders'
import { isMinor } from '../lib/shakes'
import { toast } from '../lib/toast'
import type { Profile } from '../lib/types'
import { useMenu } from '../lib/useMenu'
import { parseYmd, weekdayIndex, ymd } from '../lib/week'
import { isComplete, useStore } from '../store'

export default function Ahead() {
  const profile = useStore((s) => s.profile)
  const [params] = useSearchParams()
  const next = params.get('week') === 'next'
  return isComplete(profile) ? <Week key={String(next)} p={profile} next={next} /> : <Navigate to="/quiz" replace />
}
const DAY = new Intl.DateTimeFormat('en-US', { weekday: 'long' }), SHORT = new Intl.DateTimeFormat('en-US', { month: 'short', day: 'numeric' })
const dayName = (d: string) => DAY.format(parseYmd(d))
interface Place { date: string; slot: Slot; /** they are filling the week themselves, so the next empty place comes after it */ walk?: boolean }

function Week({ p, next }: { p: Profile; next: boolean }) {
  const { food, setFood, planner } = useStore(), nav = useNavigate()
  const [params] = useSearchParams()
  const dates = menuDates(ymd(new Date()), next), { days, menu, lib, ask, save, today } = useMenu(p, dates)
  const check = params.get('from') === 'check', hide = isMinor(p) || !!food.hideNumbers, planned = hasMenu(menu, dates)
  const [time, setTime] = useState(false), [mine, setMine] = useState(false), [place, setPlace] = useState<Place>(), [open, setOpen] = useState<{ date: string; slot: Slot; x: MenuPick }>(), [undo, setUndo] = useState<Menu>(), [seed, setSeed] = useState(1)
  const t = { ...DEFAULT_REMIND, ...planner.times }, clock = new Date().toTimeString().slice(0, 5)
  /** Breakfast is over at noon, and what they already ate is done. */
  const ahead = (d: PlanDay): Slot[] => { const at = mealTimes(d.slots.length, t.wake, t.sleep), names = mealNames(p.meals); return d.date > today ? d.slots : d.slots.filter((s) => !dayOf(food, today).meals[s.id] && at[names.indexOf(s.name)] >= clock) }
  const empties = (m: Menu): Place[] => days.flatMap((d) => ahead(d).filter((s) => !m.days[d.date]?.[s.id]).map((slot) => ({ date: d.date, slot })))
  const free = !!menu.flow && dates.some((d) => flows(menu, d)), real = followed(food)
  /** Planning meals means they follow the plan again. */
  const resume = (m: Menu): Menu => { const { flow: _, ...rest } = m; return free ? rest : m }
  const fill = (m: Menu, n = seed): Menu => { const c = ask(resume(m), n); return c ? fitLimit(c, fillMenu({ ...c, days: days.map((d) => ({ ...d, slots: ahead(d) })) })) : m }
  const choose = () => { save(fill(menu), true); setMine(false); setTime(false); toast('Your meals are planned.'); window.scrollTo({ top: 0 }) }
  const other = () => { setUndo(menu); setSeed(seed + 1); save(fill(clearChosen(menu, dates), seed + 1)); toast('Here is another week. What you picked yourself stayed.') }
  const setCook = (d: string, v: CookTime) => setFood((f) => ({ ...f, menu: { ...menu, time: { ...menu.time, [weekdayIndex(parseYmd(d))]: v } } }))
  const pick = (pl: Place, x: MenuPick, serves: number) => {
    const m = setPick(resume(menu), pl.date, pl.slot.id, x, serves), left = empties(m)
    save(m, !planned)
    const n = pl.walk ? left.find((e) => e.date > pl.date || (e.date === pl.date && days.find((d) => d.date === pl.date)!.slots.findIndex((s) => s.id === e.slot.id) > days.find((d) => d.date === pl.date)!.slots.findIndex((s) => s.id === pl.slot.id))) ?? left[0] : undefined
    toast(`${dayName(pl.date)}: ${x.name}.`)
    setPlace(n && { ...n, walk: true })
  }
  const start = () => { setMine(true); setTime(false); setPlace({ ...empties(menu)[0], walk: true }) }
  const setKitchen = (k: Kitchen) => setFood((f) => { const { kitchen: _, ...rest } = menu; return { ...f, menu: { ...rest, ...(k === 'full' ? {} : { kitchen: k }) } } })
  const skip = (forGood: boolean) => { setFood((f) => ({ ...f, menu: { ...menu, ...(forGood ? { off: true as const } : { flow: { from: dates[0], to: dates[dates.length - 1] } }) } })); toast(forGood ? 'We will not ask on Sundays. You can follow a meal plan any time on the Eat tab.' : 'No meal plan this week. Your goals for the day still count.'); done() }
  const now = place && menu.days[place.date]?.[place.slot.id], week = ask(), dish = open && lib?.meals.find((m) => m.id === open.x.id), asking = place && week
  const showTime = time || (!planned && !mine), gaps = planned || mine ? empties(menu).length : 0
  const done = () => nav('/plan')
  return (
    <Screen title="Meal plan" kicker={check ? 'Sunday check-in' : undefined} subtitle={planned || mine ? 'Tap a meal for the recipe, or change it.' : next ? 'Want your meals for next week planned too?' : 'Your meals for the rest of this week.'} action={check ? undefined : <LinkButton to="/eat?part=meals" size="sm" icon="back">Eat</LinkButton>}>
      {!check && <Segmented label="Which week" value={next ? 'next' : 'this'} options={[{ v: 'this', label: 'This week' }, { v: 'next', label: 'Next week' }]} onChange={(v) => nav(v === 'next' ? '/ahead?week=next' : '/ahead', { replace: true })} />}
      {check && !planned && !mine && (
        <Card tone="hero" help="skip-meals">
          <h2 className="text-lg font-bold leading-snug">Rather go with the flow?</h2>
          <p className="mt-1 text-sm">You do not need a meal plan. Eat what you like and log it as you go.</p>
          <div className="mt-3 grid gap-2"><Button block variant="secondary" onClick={() => skip(false)}>Skip meals this week</Button><Button size="sm" block variant="ghost" onClick={() => skip(true)}>Don't ask me on Sundays</Button></div>
        </Card>
      )}
      {!check && free && <div className="flex flex-wrap items-center justify-between gap-2 rounded-2xl bg-surface2 px-3 text-sm"><p className="min-w-0 flex-1 py-2">You go without a meal plan now.{planned ? ' These meals are kept for you.' : ''}</p><Button size="sm" variant="ghost" onClick={() => { setFood((f) => ({ ...f, menu: setFollow(menu, true, today) })); toast('You follow your meal plan again.') }}>Follow it</Button></div>}
      {!check && !free && menu.off && <div className="flex flex-wrap items-center justify-between gap-2 rounded-2xl bg-surface2 px-3 text-sm"><p className="min-w-0 flex-1 py-2">We do not ask about meals on Sundays.</p><Button size="sm" variant="ghost" onClick={() => { setFood((f) => { const { off: _, ...rest } = menu; return { ...f, menu: rest } }); toast('We ask again on Sundays.') }}>Ask me again</Button></div>}
      <AllergyAsk p={p} />
      <TasteAsk p={p} />
      <FamilyCard />

      {showTime && (
        <Card help="meal-plan">
          <h2 className="text-lg font-bold leading-snug">Which days can you cook, and how much time do you have?</h2>
          <p className="mt-1 text-sm text-muted">Pre-made is a day without cooking: food that comes ready, or leftovers. Little is up to 15 minutes, some up to 35, and lots is for a bigger dish.</p>
          <ul className="mt-2 divide-y divide-line">
            {dates.map((d) => (
              <li key={d} className="flex flex-wrap items-center gap-2 py-2">
                <span className="min-w-24 flex-1 font-semibold">{dayName(d)}</span>
                <span role="group" aria-label={`Time to cook on ${dayName(d)}`} className="flex flex-wrap gap-1.5">{(Object.keys(COOK) as CookTime[]).map((k) => <Chip key={k} className="px-3!" on={timeOn(menu, d) === k} onClick={() => setCook(d, k)}>{COOK[k].label}</Chip>)}</span>
              </li>
            ))}
          </ul>
          <h3 className="mt-3 font-bold" id="kitchen">What can you cook with?</h3>
          <div role="group" aria-labelledby="kitchen" className="mt-2 flex flex-wrap gap-2">{(Object.keys(KITCHEN) as Kitchen[]).map((k) => <Chip key={k} on={kitchenOf(menu) === k} onClick={() => setKitchen(k)}>{KITCHEN[k]}</Chip>)}</div>
          {kitchenOf(menu) !== 'full' && <p className="mt-2 text-sm text-muted">{kitchenOf(menu) === 'micro' ? 'You get microwave, ready-made and no-cook meals. Heat food until it steams all through (165 F), stir it halfway, and let it stand for 2 minutes.' : 'You get ready-made and no-cook meals: open, put together, eat. Keep cold food in a fridge or a cooler.'}</p>}
        </Card>
      )}
      {week && <FoodCost p={p} ask={week} save={save} />}
      {!planned && !mine && (
        <div className="grid gap-2">
          <Button size="lg" block disabled={!lib} onClick={choose}>Choose for me</Button>
          <Button size="lg" block variant="secondary" disabled={!lib} onClick={start}>Pick my own meals</Button>
        </div>
      )}
      {(planned || mine) && (
        <>
          {gaps > 0 && <Card tone="flat"><p className="text-sm">{gaps} {gaps === 1 ? 'meal is' : 'meals are'} still open.</p><Button size="sm" className="mt-2" onClick={() => { save(fill(menu), !planned); toast('The rest is filled in.') }}>Choose the rest for me</Button></Card>}
          {planned && <Groceries p={p} dates={dates} />}
          {check && <Button size="lg" block onClick={done}>Done</Button>}
          <div className="grid grid-cols-[repeat(auto-fit,minmax(min(100%,9rem),1fr))] gap-2">
            {time ? <Button size="sm" onClick={() => { setUndo(menu); save(fill(clearChosen(menu, dates))); setTime(false); toast('Your week fits the new times. What you picked yourself stayed.') }}>Use these times</Button> : <Button size="sm" variant="secondary" onClick={() => setTime(true)}>Change my cooking time</Button>}
            <Button size="sm" variant="secondary" onClick={other}>Show me other meals</Button>
            {undo && <Button size="sm" variant="ghost" onClick={() => { save(undo); setUndo(undefined) }}>Undo</Button>}
          </div>
          {days.map((d) => <DayCard key={d.date} food={food} d={d} p={p} menu={free ? menu : real} hide={hide} slots={d.slots.filter((s) => menu.days[d.date]?.[s.id] || dayOf(food, d.date).meals[s.id]?.what || ahead(d).includes(s))} extra={food.planned[d.date] ?? []} onOpen={(slot, x) => setOpen({ date: d.date, slot, x })} onChange={(slot) => setPlace({ date: d.date, slot })} onExtra={(id) => setFood((f) => unplan(f, d.date, id))} />)}
          <Why>We leave out your allergies, what you do not eat and every meal with an X. Meals with a star come more often. On leg and full body days the big meal has rice, pasta, potatoes, beans or bread, because those days use the most energy. Leftovers are eaten within 3 days, so you cook less and waste less.</Why>
        </>
      )}

      {place && asking && <PickDish key={`${place.date}${place.slot.id}`} ask={asking} day={days.find((d) => d.date === place.date)!} slot={place.slot} now={now} name={`${dayName(place.date)}, ${place.slot.name.toLowerCase()}`} hide={hide}
        onPick={(m) => pick(place, pickOf(m, portionFor(m, place.slot, p), { mine: true }), m.serves)}
        onServings={(n) => save(tidy({ ...menu, days: { ...menu.days, [place.date]: { ...menu.days[place.date], [place.slot.id]: { ...now!, n } } } }))}
        onEmpty={() => { save(setPick(menu, place.date, place.slot.id, undefined)); setPlace(undefined) }} onClose={() => setPlace(undefined)} />}
      {open && dish && <DishSheet d={mealFor(dish, p) ?? dish} p={p} date={open.date} hide={hide} make={toCook(free ? menu : real, open.date, open.slot.id, food) || open.x.n} onClose={() => setOpen(undefined)}
        plan={{ slot: open.slot.id, eat: open.date === today && !dayOf(food, today).meals[open.slot.id] ? () => setFood((f) => eatPick(f, today, open.slot, open.x, p, Date.now(), plantsIn(dish))) : undefined }} />}
    </Screen>
  )
}

function DayCard({ food, d, p, menu, hide, slots, extra, onOpen, onChange, onExtra }: { food: FoodState; d: PlanDay; p: Profile; menu: Menu; hide: boolean; slots: Slot[]; extra: { id: string; name: string }[]; onOpen: (s: Slot, x: MenuPick) => void; onChange: (s: Slot) => void; onExtra: (id: string) => void }) {
  const name = dayName(d.date)
  return (
    <Card>
      <div className="flex flex-wrap items-baseline justify-between gap-x-3"><h2 className="text-lg font-bold">{name}<span className="ml-2 text-sm font-normal text-muted">{SHORT.format(parseYmd(d.date))}</span></h2><p className="text-sm text-muted">{d.focus === 'Rest' ? 'Rest day' : d.focus === 'Legs' ? 'Leg day' : d.focus}{isBigDay(d.focus) ? ', more energy' : ''}</p></div>
      <ul className="mt-1 divide-y divide-line">
        {slots.map((s) => {
          const x = menu.days[d.date]?.[s.id], along = eatersOf(food, d.date, s.id), ate = dayOf(food, d.date).meals[s.id]?.what, was = menuOf(food).days[d.date]?.[s.id]
          if (ate && !(x && sameDish(ate, x.name))) return <li key={s.id} className="py-3"><span className="block text-xs font-semibold uppercase tracking-wide text-muted">{s.name}</span><span className="block break-words font-semibold leading-snug">{ate}</span><span className="block text-sm text-muted">{was ? `You had this instead of ${was.name}` : 'You had this'}</span></li>
          return (
            <li key={s.id} className="flex items-center gap-2 py-1">
              {x ? (
                <button className="min-h-14 min-w-0 flex-1 py-1 text-left" onClick={() => onOpen(s, x)}>
                  <span className="block text-xs font-semibold uppercase tracking-wide text-muted">{s.name}</span>
                  <span className="block break-words font-semibold leading-snug">{x.name}</span>
                  <span className="block text-sm text-muted">{x.left ? `Left over from ${dayName(x.left)}` : `${x.mins} min`}{x.n !== 1 && `, ${servingsText(x.n)}`}{!hide && `, ${Math.round(x.kcal * x.n).toLocaleString()} kcal, ${Math.round(x.protein * x.n)} g protein`}</span>
                  {along.length > 0 && <span className="block text-sm font-semibold text-accent">With {listed(along.map((y) => y.name))}</span>}
                </button>
              ) : <p className="min-w-0 flex-1 py-3"><span className="block text-xs font-semibold uppercase tracking-wide text-muted">{s.name}</span><span className="text-sm text-muted">Nothing yet</span></p>}
              <button aria-label={`${x ? 'Change' : 'Pick'} ${s.name.toLowerCase()} on ${name}`} onClick={() => onChange(s)} className="flex size-11 shrink-0 items-center justify-center rounded-full border border-line bg-surface2"><Icon name={x ? 'swap' : 'plus'} size={18} /></button>
            </li>
          )
        })}
        {extra.map((x) => <li key={x.id} className="flex items-center gap-2 py-1"><p className="min-w-0 flex-1"><span className="block text-xs font-semibold uppercase tracking-wide text-muted">Extra</span><span className="font-semibold">{x.name}</span></p><button aria-label={`Take ${x.name} off the plan`} className="flex size-11 items-center justify-center text-muted" onClick={() => onExtra(x.id)}><Icon name="x" size={18} /></button></li>)}
      </ul>
      {!isMinor(p) && <LinkButton to={`/log?plan=${d.date}`} size="sm" variant="ghost" icon="plus" aria-label={`Add food to ${name}`}>Add something extra</LinkButton>}
    </Card>
  )
}
