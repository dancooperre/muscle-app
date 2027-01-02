import { useState } from 'react'
import { Navigate, useNavigate, useSearchParams } from 'react-router-dom'
import { Fold, Inbox, PartBar, Tiles } from '../components/Simple'
import { EAT_PARTS, STEP, partIn } from '../lib/simple'
import { AllergyAsk, AllergyInfo, EatsAsk, EatsInfo } from '../components/Allergy'
import { safeLines } from '../lib/allergens'
import MyShakes from '../components/MyShakes'
import MadeShake from '../components/MadeShake'
import EatAgain from '../components/EatAgain'
import ChangeMeal from '../components/ChangeMeal'
import DayLine from '../components/DayLine'
import Icon from '../components/Icon'
import Logged from '../components/Logged'
import FoodSheet from '../components/FoodSheet'
import { DefaultAsk, PickShake } from '../components/TodayShake'
import { PowderAsk } from '../components/TeenPowder'
import { FuelRing } from '../components/food'
import { Badge, Button, Card, LinkButton, ProgressBar, Screen, SectionTitle, Why, cx, inputCls } from '../components/ui'
import type { Food } from '../data/foods'
import type { Meal as LibMeal } from '../data/library'
import MealIdeas from '../components/MealIdeas'
import { SMALL_APPETITE_TIPS } from '../data/meals'
import { eatPlanned, removeEntry, toggleMeal, type Meal as MealSlot } from '../lib/food'
import { extrasOf, plantsIn, sumOf } from '../lib/bites'
import { eatPick, flows, followed, hasMenu, menuDates, menuOf, servingsText, setFollow, toCook, type MenuPick } from '../lib/menu'
import { mealFor } from '../lib/library'
import { DishSheet, useLibrary } from '../components/Dish'
import { teenIdeas } from '../lib/foods'
import { onTarget } from '../lib/fuel'
import { toast } from '../lib/toast'
import { greet } from '../lib/name'
import { drinkShake } from '../lib/shakebook'
import type { Profile } from '../lib/types'
import { addDays, parseYmd, weekKey, ymd } from '../lib/week'
import { useEat } from '../lib/useEat'
import { isComplete, useStore } from '../store'

export default function Eat() {
  const profile = useStore((s) => s.profile)
  return isComplete(profile) ? <EatToday p={profile} /> : <Navigate to="/quiz" replace />
}

function EatToday({ p }: { p: Profile }) {
  const { food, setFood } = useStore()
  const { date, target, pick, shake, day, had, meals, gap, minor, hide, fuel, easy, week, bite, spread, care, tip, extra } = useEat(p)
  const [open, setOpen] = useState<Food>(), [recipe, setRecipe] = useState<{ slot: MealSlot; x: MenuPick }>()
  const lib = useLibrary(), menu = followed(food), free = flows(menuOf(food), date), [change, setChange] = useState<MealSlot>(), week7 = menuDates(date, false), dish = recipe && lib?.meals.find((m) => m.id === recipe.x.id)
  const follow = (on: boolean) => { setFood((f) => ({ ...f, menu: setFollow(menuOf(f), on, date) })); toast(on ? 'Your meals are back on Today.' : 'Planned meals are hidden. Log what you eat as you go.') }
  const seen = (k: string) => setFood((f) => ({ ...f, seen: { ...f.seen, [k]: date } }))
  const planned = food.planned[date] ?? []
  const teen = minor ? teenIdeas(p) : undefined
  const cut = (p.goal === 'cut' || p.goal === 'same') && !minor
  const shakes = day.log.filter((x) => x.kind === 'shake')
  const made = shakes.findLast((x) => x.food) // a ready-made one they had today
  const others = extrasOf(day), extras = sumOf(others)
  const drink = () => setFood((f) => drinkShake(f, p, date, { id: shake.from, name: shake.name, amounts: shake.amounts }))
  const left = food.shopping.filter((x) => !x.done && !x.gone).length
  const [params, setParams] = useSearchParams(), nav = useNavigate(), part = partIn(EAT_PARTS, params.get('part')) ?? 'today'
  const ring = minor ? (
        <Card tone="hero" help="eat"><h2 className="font-bold">Today</h2><p className="mt-1 text-sm text-muted">{free ? 'Log what you eat as you go.' : `Eat ${meals.length} good meals${cut ? '' : ' and your shake'}. Tick them off as you go.`}</p></Card>
      ) : (
        <Card tone="hero" help="eat">
          <div className="flex flex-wrap items-center gap-4">
            <FuelRing total={fuel.total} hide={hide} easy={easy} />
            <div className="min-w-[min(100%,6.5rem)] flex-1"><h2 className="text-lg font-extrabold">Daily Fuel</h2><p className="mt-1 text-sm text-muted">{bite?.text && !hide ? bite.text : fuel.total >= 99 ? 'All filled up. Nice work.' : bite ? `Next: ${bite.foods.map((f) => f.name.replace(/,.*$/, '').toLowerCase()).join(' or ')}.` : ''}</p></div>
          </div>
          {bite && bite.foods.length > 0 && <div className="mt-3 flex flex-wrap gap-2">{bite.foods.map((f) => <Button key={f.id} size="sm" variant="secondary" onClick={() => setOpen(f)}>{f.name.replace(/,.*$/, '')}</Button>)}</div>}
          {!hide && (
            <div className="mt-4 space-y-3">
              <Bar label="Protein" value={had.protein} max={target.protein} unit="g" />
              {!easy && <Bar label="Calories" value={had.kcal} max={target.kcal} unit="kcal" />}
              {!easy && <Bar label="Fruit, vegetables and fiber" value={Math.round(fuel.plants)} max={20} unit="fuel" />}
            </div>
          )}
          <p className="mt-3 text-sm font-semibold">{easy ? `Easy week until ${SHORT.format(parseYmd(food.easyUntil!))}. Only protein counts.` : hide ? '' : onTarget(week)}</p>
          {!hide && <Why>Protein fills up to 50, calories up to 30, and fruit, vegetables and fiber up to 20. Ticking a meal adds its share, so you never have to log food. Eating more than your target never takes any away. {extra > 0 ? `Today includes ${extra} extra kcal to make up for a low day.` : 'A day counts as on target from 80.'}</Why>}
        </Card>
      )
  const menuAsk = !free && !hasMenu(menuOf(food), week7) && food.seen.menu !== weekKey(parseYmd(date)) && (
        <Card help="meal-plan"><h2 className="font-bold">Want a meal plan for the rest of this week?</h2><p className="mt-1 text-sm text-muted">Choose for me, or pick your own meals. It fills your shopping list too.</p><div className="mt-3 grid grid-cols-[repeat(auto-fit,minmax(min(100%,8rem),1fr))] gap-2"><LinkButton to="/ahead" size="sm" variant="primary">Plan my meals</LinkButton><Button size="sm" variant="secondary" onClick={() => setFood((f) => ({ ...f, seen: { ...f.seen, menu: weekKey(parseYmd(date)) } }))}>Not now</Button></div></Card>
      )
  const logButtons = <>
      <LinkButton to="/snacks" block icon="plus">Log a snack or dessert</LinkButton>
      {!minor && <LinkButton to="/log" block icon="plus">Add one food or a drink</LinkButton>}
  </>
  const kindWords = <>
      {care && (
        <Card><h2 className="font-bold">You may not be eating enough</h2><p className="mt-1 text-sm">The last 3 days look very low. If you ate more than you ticked off, that is fine. If food has been hard lately, small meals and shakes can help, and a doctor or dietitian is a good person to talk to.</p><Button size="sm" variant="secondary" className="mt-3" onClick={() => seen('care')}>Okay</Button></Card>
      )}
      {!care && spread && (
        <Card><h2 className="font-bold">Yesterday was a bit low</h2><p className="mt-1 text-sm">{hide ? 'Want to eat a little more over the next days?' : `Want to add ${spread.kcal} kcal a day for ${spread.days === 1 ? '1 day' : `${spread.days} days`} to catch up?`}</p><div className="mt-3 grid grid-cols-2 gap-2"><Button size="sm" onClick={() => setFood((f) => ({ ...f, extra: { from: date, ...spread } }))}>Yes, spread it</Button><Button size="sm" variant="secondary" onClick={() => seen('spread')}>No thanks</Button></div></Card>
      )}
      {!care && !spread && tip && (
        <Card><p className="text-xs font-semibold uppercase tracking-widest text-muted">Tip of the day</p><h2 className="mt-1 font-bold">{tip.title}</h2><ul className="mt-2 space-y-1.5 text-sm">{tip.lines.map((t) => <li key={t} className="flex gap-2"><span aria-hidden className="text-accent">•</span>{t}</li>)}</ul><div className="mt-3 grid grid-cols-2 gap-2"><Button size="sm" variant="secondary" onClick={() => seen('tip')}>Got it</Button><Button size="sm" variant="ghost" onClick={() => setFood((f) => ({ ...f, tipsOff: true }))}>Turn tips off</Button></div></Card>
      )}
  </>
  const plannedToday = planned.length > 0 && (
        <div>
          <SectionTitle>Planned for today</SectionTitle>
          <Card className="py-2!"><ul className="divide-y divide-line">{planned.map((x) => <li key={x.id}><Tick on={false} title={x.name} note={hide ? undefined : `${x.kcal.toLocaleString()} kcal, ${x.protein} g protein`} onClick={() => setFood((f) => eatPlanned(f, date, x.id))} /></li>)}</ul></Card>
        </div>
      )
  const changeIt = (m: MealSlot) => <button aria-label={`Change ${m.name.toLowerCase()}`} className="flex size-11 shrink-0 items-center justify-center rounded-full border border-line bg-surface2" onClick={() => setChange(m)}><Icon name="swap" size={18} /></button>
  const ate = meals.filter((m) => day.meals[m.id])
  const mealList = free ? (
      <div>
        <SectionTitle>What you ate</SectionTitle>
        <Card className="py-2!">
          {ate.length + shakes.length === 0 ? <p className="py-3 text-sm text-muted">Nothing logged yet today.</p> : <ul className="divide-y divide-line">
            {ate.map((m) => { const x = day.meals[m.id]; return <Had key={m.id} title={m.name} what={x.what} note={hide ? undefined : `${x.kcal.toLocaleString()} kcal, ${x.protein} g protein`} onRemove={() => setFood((f) => toggleMeal(f, date, m))} /> })}
            {shakes.map((x) => <Logged key={x.id} x={x} date={date} hide={hide} />)}
          </ul>}
          <LinkButton to="/meal" block icon="plus" className="my-2">Log a meal</LinkButton>
        </Card>
        <Button size="sm" variant="ghost" block className="mt-1" onClick={() => follow(true)}>Follow a meal plan</Button>
      </div>
  ) : <>
      <div>
        <SectionTitle action={hasMenu(menuOf(food), week7) ? <LinkButton to="/ahead" size="sm" variant="ghost">My week</LinkButton> : undefined}>Meals</SectionTitle>
        <Card className="py-2!">
          <ul className="divide-y divide-line">
            {meals.map((m) => {
              const mine = day.meals[m.id], on = !!mine
              if (mine?.what) return <Had key={m.id} title={m.name} what={mine.what} note={hide ? undefined : `${mine.kcal.toLocaleString()} kcal, ${mine.protein} g protein`} onRemove={() => setFood((f) => toggleMeal(f, date, m))} />
              const x = menu.days[date]?.[m.id]
              if (x && !on) return <li key={m.id} className="flex items-center gap-2"><div className="min-w-0 flex-1"><Tick on={false} title={`${m.name}: ${x.name}`} note={[x.left ? 'Leftovers' : `${x.mins} min`, ...(x.n === 1 ? [] : [servingsText(x.n)]), ...(hide ? [] : [`${Math.round(x.kcal * x.n).toLocaleString()} kcal, ${Math.round(x.protein * x.n)} g protein`])].join(', ')} onClick={() => setFood((f) => eatPick(f, date, m, x, p, Date.now(), lib && plantsOf(lib.meals, x.id)))} /></div><div className="flex shrink-0 flex-col gap-1 py-2"><button aria-label={`Recipe for ${x.name}`} className="flex size-11 shrink-0 items-center justify-center rounded-full border border-line bg-surface2" onClick={() => setRecipe({ slot: m, x })}><Icon name="info" size={18} /></button>{changeIt(m)}</div></li>
              return <li key={m.id} className="flex items-center gap-2"><div className="min-w-0 flex-1"><Tick on={on} title={m.name} note={hide ? undefined : `about ${(on ? day.meals[m.id].kcal : m.kcal).toLocaleString()} kcal, ${on ? day.meals[m.id].protein : m.protein} g protein`} onClick={() => setFood((f) => toggleMeal(f, date, m, Date.now()))} /></div>{!on && changeIt(m)}</li>
            })}
            <li><Tick on={shakes.length > 0} title={`Shake: ${shakes[0]?.name ?? shake.name}`} note={hide ? undefined : `${(shakes[0]?.kcal ?? Math.round(shake.totals.kcal)).toLocaleString()} kcal, ${shakes[0]?.protein ?? Math.round(shake.totals.protein)} g protein`}
              onClick={() => (shakes.length ? setFood((f) => removeEntry(f, date, shakes[0].id)) : drink())} /></li>
            {shakes.slice(1).map((x) => <Logged key={x.id} x={x} date={date} hide={hide} />)}
          </ul>
        </Card>
        <Button size="sm" variant="ghost" block className="mt-1" onClick={() => follow(false)}>I don't follow a meal plan</Button>
      </div>
  </>
  const extrasToday = others.length > 0 && (
        <div data-help="snacks-today">
          <SectionTitle>Snacks, desserts and extras</SectionTitle>
          <Card className="py-2!">
            {!hide && <p className="pt-2 text-sm font-semibold">Together {extras.kcal.toLocaleString()} kcal and {extras.protein} g protein, counted in today.</p>}
            <ul className="divide-y divide-line">{others.map((x) => <Logged key={x.id} x={x} date={date} hide={hide} />)}</ul>
          </Card>
        </div>
      )
  const shakeCard = <>
      <DefaultAsk date={date} />
      <Card help="today-shake">
        <div className="flex items-start justify-between gap-2"><h2 className="font-bold">Today's shake: {made?.name ?? shake.name}</h2>{made ? <Badge tone="accent">You had it</Badge> : shake.from === food.main ? <Badge tone="accent">Your default</Badge> : shake.from === pick.id && <Badge tone="accent">Best for you</Badge>}</div>
        {!hide && <p className="mt-1 text-sm text-muted">{(made?.kcal ?? Math.round(shake.totals.kcal)).toLocaleString()} kcal, {made?.protein ?? Math.round(shake.totals.protein)} g protein</p>}
        {!made && shake.changed.length > 0 && <p className="mt-1 text-sm">{shake.changed.join('. ')}.</p>}
        <div className="mt-3 grid gap-2">
          <LinkButton to="/shake" variant="primary" block>Open the shake builder</LinkButton>
          <MyShakes p={p} date={date} hide={hide} />
          <PickShake p={p} date={date} now={shake.from} best={pick.id} hide={hide} />
          <MadeShake p={p} date={date} hide={hide} />
          {!hide && gap >= 100 && <LinkButton to="/shake?fill=1" block>Fill my gap: {gap.toLocaleString()} kcal left</LinkButton>}
        </div>
        {!made && <Why>{pick.why}</Why>}
      </Card>
  </>
  const foodLinks = <>
      <div className="grid grid-cols-2 gap-2">
        <LinkButton to="/recipes" size="sm">My recipes</LinkButton>
        <LinkButton to="/shopping" size="sm">Shopping list{left ? ` (${left})` : ''}</LinkButton>
        <LinkButton to="/ahead" size="sm">Meal plan</LinkButton>
      </div>
  </>
  const teenFoods = teen && ([['Good for energy', teen.energy], ['Good for protein', teen.protein]] as const).map(([t, l]) => <Card key={t}><h2 className="font-bold">{t}</h2><p className="mt-1 text-sm">{l.map((f) => f.name.replace(/,.*$/, '')).filter((n, i, a) => a.indexOf(n) === i).join(', ')}.</p></Card>)
  const smallAppetite = p.appetite === 'small' && !cut && (
        <Card><h2 className="font-bold">When you get full fast</h2><ul className="mt-2 space-y-2 text-sm">{safeLines(SMALL_APPETITE_TIPS, p).map((t) => <li key={t} className="flex gap-2"><span aria-hidden className="text-accent">•</span>{t}</li>)}</ul></Card>
      )
  const eatSettings = !minor && (
        <Card>
          <h2 className="font-bold">Eating settings</h2>
          <div className="mt-1 divide-y divide-line">
            <Switch label="Hide all numbers" note="Only words and ticks, no calories or scores." on={!!food.hideNumbers} onClick={() => setFood((f) => ({ ...f, hideNumbers: !f.hideNumbers }))} />
            <Switch label="One tip a day" on={!food.tipsOff} onClick={() => setFood((f) => ({ ...f, tipsOff: !f.tipsOff }))} />
            <Switch label="Easy week" note={easy ? 'Only protein counts until the date below.' : 'For travel, holidays or a busy stretch. Only protein counts.'} on={easy} onClick={() => setFood((f) => ({ ...f, easyUntil: easy ? undefined : ymd(addDays(parseYmd(date), 6)) }))} />
          </div>
          {easy && <label className="mt-1 block text-sm text-muted">Until<input type="date" className={`${inputCls} mt-1`} min={date} value={food.easyUntil} onChange={(e) => { const v = e.target.value; if (v >= date) setFood((f) => ({ ...f, easyUntil: v })) }} /></label>}
        </Card>
      )
  const recipeSheet = recipe && dish && <DishSheet d={mealFor(dish, p) ?? dish} p={p} date={date} hide={hide} make={toCook(menu, date, recipe.slot.id, food) || recipe.x.n} onClose={() => setRecipe(undefined)} plan={{ slot: recipe.slot.id, eat: () => setFood((f) => eatPick(f, date, recipe.slot, recipe.x, p, Date.now(), plantsIn(dish))) }} />
  const changeSheet = change && <ChangeMeal p={p} date={date} slot={change} hide={hide} onClose={() => setChange(undefined)} />
  const foodSheet = open && <FoodSheet food={open} p={p} date={date} hide={hide} onClose={() => setOpen(undefined)} />

  if (STEP.parts) return (
    <Screen title="Eat" kicker={greet(p.name)}>
      <PartBar parts={EAT_PARTS} now={part} onPick={(id) => { setParams(id === 'today' ? {} : { part: id }, { replace: true }); window.scrollTo(0, 0) }} />
      {part === 'today' && <>
        <Inbox><AllergyAsk p={p} /><EatsAsk p={p} />{minor && <PowderAsk p={p} />}{care || spread ? kindWords : null}<DefaultAsk date={date} /></Inbox>
        <LinkButton to="/scan" variant="primary" size="lg" block icon="barcode">Scan a food</LinkButton>
        {plannedToday}
        {mealList}
        {extrasToday}
        <Fold title="Add something else" note={minor ? 'A meal, snack or dessert' : 'A meal, snack, dessert or drink'} icon="plus" keep="eat-add"><LinkButton to="/meal" block icon="plus">Log a meal</LinkButton>{logButtons}</Fold>
        <Fold help="again" title="Eat it again" note="What you had before" icon="undo" keep="eat-again"><EatAgain p={p} date={date} hide={hide} /></Fold>
        <Fold help="eat" title={minor ? 'How today is going' : 'Daily Fuel'} note={minor || hide ? 'Your day so far' : `${Math.round(had.kcal).toLocaleString()} of ${target.kcal.toLocaleString()} kcal, ${Math.round(had.protein)} of ${target.protein} g protein`} icon="progress" keep="eat-day">{ring}<DayLine p={p} /></Fold>
        {!care && !spread && tip && <Fold title={`Tip: ${tip.title}`} icon="info">{kindWords}</Fold>}
      </>}
      {part === 'meals' && <>
        <Tiles parts={[{ id: '/meals', label: 'All meals', note: 'Breakfast to dessert', icon: 'eat' }, { id: '/ahead', label: 'Meal plan', note: 'Your week', icon: 'calendar' }, { id: '/shopping', label: 'Shopping list', note: left ? `${left} to buy` : 'Nothing to buy yet', icon: 'list' }, { id: '/recipes', label: 'My recipes', note: 'The ones you saved', icon: 'star' }]} onPick={(to) => { void nav(to) }} />
        {menuAsk}
        <MealIdeas p={p} hide={hide} />
        {teenFoods}
        {smallAppetite}
      </>}
      {part === 'shakes' && <>{shakeCard}{minor && <PowderAsk p={p} />}</>}
      {part === 'you' && <>
        <Tiles parts={[{ id: '/quiz?edit=allergies', label: 'Allergies', note: 'What we leave out', icon: 'info' }, { id: '/quiz?edit=eats', label: 'How I eat', note: 'All food, fish, no meat', icon: 'eat' }, { id: '/family', label: 'Family', note: 'Who eats with you', icon: 'user' }, { id: '/quiz?edit=dislikes', label: 'Dislikes', note: 'Foods you skip', icon: 'x' }]} onPick={(to) => { void nav(to) }} />
        <EatsInfo p={p} /><AllergyInfo p={p} />
        <Card help="follow-plan"><Switch label="Follow a meal plan" note={free ? 'Off: Today only shows what you log.' : 'Your meals show on Today and on Plan.'} on={!free} onClick={() => follow(free)} /></Card>
        {eatSettings}
      </>}
      {changeSheet}
      {recipeSheet}
      {foodSheet}
    </Screen>
  )
  return (
    <Screen title="Eat" kicker={greet(p.name)}>
      <LinkButton to="/scan" variant="primary" size="lg" block icon="barcode">Scan a food</LinkButton>
      {ring}
      <DayLine p={p} />
      <AllergyAsk p={p} />
      <EatsAsk p={p} />
      {menuAsk}
      {logButtons}
      <EatAgain p={p} date={date} hide={hide} />

      {kindWords}
      {plannedToday}
      {mealList}
      {extrasToday}
      {shakeCard}
      <EatsInfo p={p} />
      <AllergyInfo p={p} />
      {minor && <PowderAsk p={p} />}

      {foodLinks}
      {teenFoods}
      {smallAppetite}
      <MealIdeas p={p} hide={hide} />
      {eatSettings}
      {changeSheet}
      {recipeSheet}
      {foodSheet}
    </Screen>
  )
}

const plantsOf = (meals: readonly LibMeal[], id: string) => { const m = meals.find((x) => x.id === id); return m && plantsIn(m) }
const SHORT = new Intl.DateTimeFormat('en-US', { month: 'short', day: 'numeric' })
function Switch({ label, note, on, onClick }: { label: string; note?: string; on: boolean; onClick: () => void }) {
  return (
    <button role="switch" aria-checked={on} onClick={onClick} className="flex min-h-14 w-full items-center gap-3 py-2 text-left">
      <span className="min-w-0 flex-1"><span className="block font-semibold">{label}</span>{note && <span className="block text-sm text-muted">{note}</span>}</span>
      <span aria-hidden className={cx('flex h-7 w-12 shrink-0 items-center rounded-full border p-0.5 transition', on ? 'justify-end border-accent bg-accent' : 'border-line bg-surface2')}><span className={cx('size-5 rounded-full', on ? 'bg-accent-ink' : 'bg-muted')} /></span>
    </button>
  )
}
function Bar({ label, value, max, unit }: { label: string; value: number; max: number; unit: string }) {
  return <div><p className="mb-1 flex justify-between text-sm"><span className="font-semibold">{label}</span><span className="tabular-nums text-muted">{Math.round(value).toLocaleString()} of {max.toLocaleString()} {unit}</span></p><ProgressBar value={Math.min(max, Math.round(value))} max={max} label={label} /></div>
}
/** Something they had besides the meals and the shake. */
/** A meal they logged themselves: it is done, and it shows what it was. */
function Had({ title, what, note, onRemove }: { title: string; what?: string; note?: string; onRemove: () => void }) {
  return (
    <li className="flex items-center gap-3 py-2">
      <span aria-hidden className="flex size-8 shrink-0 items-center justify-center rounded-xl border-2 border-accent bg-accent text-accent-ink"><Icon name="check" size={18} /></span>
      <p className="min-w-0 flex-1"><span className="block font-semibold">{title}</span>{what && <span className="block break-words text-sm">{what}</span>}{note && <span className="block text-sm text-muted">{note}</span>}</p>
      <button aria-label={`Remove ${title}`} className="flex size-11 shrink-0 items-center justify-center text-muted" onClick={onRemove}><Icon name="x" size={18} /></button>
    </li>
  )
}
function Tick({ on, title, note, onClick }: { on: boolean; title: string; note?: string; onClick: () => void }) {
  return (
    <button role="checkbox" aria-checked={on} onClick={onClick} className="flex min-h-14 w-full items-center gap-3 py-2 text-left">
      <span className={cx('flex size-8 shrink-0 items-center justify-center rounded-xl border-2', on ? 'border-accent bg-accent text-accent-ink' : 'border-line bg-surface2')}>{on && <Icon name="check" size={18} />}</span>
      <span className="min-w-0"><span className="block font-semibold">{title}</span>{note && <span className="block text-sm text-muted">{note}</span>}</span>
    </button>
  )
}
