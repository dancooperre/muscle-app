import { useRef, useState } from 'react'
import { Navigate, useNavigate } from 'react-router-dom'
import { FoodAllergy } from '../components/Allergy'
import { DishSheet, useLibrary } from '../components/Dish'
import FoodGuide from '../components/FoodGuide'
import HowMuch from '../components/HowMuch'
import Icon from '../components/Icon'
import PickFood from '../components/PickFood'
import { ScanSheet } from '../components/ScanFood'
import { Badge, Button, Card, Chip, Field, LinkButton, Screen, SectionTitle, Why, inputCls } from '../components/ui'
import type { Food } from '../data/foods'
import { againFoods } from '../lib/again'
import { avoidText, hasAllergy } from '../lib/allergens'
import { aimText, minsOf, nowMins, standing } from '../lib/dayline'
import { addShopping, eaten, logMeal, newId, remember, saveProduct, type FoodState } from '../lib/food'
import { byId } from '../lib/foods'
import { withAmount } from '../lib/howmuch'
import { stepText } from '../lib/library'
import { asLines, dropHave, gapText, LEAST, makePlates, matchMeals, MOST_KCAL, plateName, plateSafe, plateSteps, proteinFor, putHave, readHave, SIZES, sortStock, stockOf, useUp as used, type Match, type Plate, type PlateSize, countLike, haveOf, likeThis, plainFood, seasonFor } from '../lib/makemeal'
import { mealTotal } from '../lib/mealtext'
import { eatPick, pickOf, servingsText } from '../lib/menu'
import { itemFrom, recipeFood } from '../lib/recipe'
import { DEFAULT_REMIND, mealTimes } from '../lib/reminders'
import { toast } from '../lib/toast'
import type { Profile } from '../lib/types'
import { useEat } from '../lib/useEat'
import { isComplete, useStore } from '../store'

export default function MakeMeal() {
  const profile = useStore((s) => s.profile)
  return isComplete(profile) ? <Make p={profile} /> : <Navigate to="/quiz" replace />
}

/** "This is what I have, make me a meal" (Dan, January 1, 2027): their food, a size, and a meal that fits the plan. */
function Make({ p }: { p: Profile }) {
  const { food, setFood, units, planner } = useStore(), nav = useNavigate(), lib = useLibrary()
  const eat = useEat(p), { date, minor, hide, meals } = eat, times = { ...DEFAULT_REMIND, ...planner.times }
  const [text, setText] = useState(''), [which, setWhich] = useState<string[]>([])
  const [ask, setAsk] = useState<string[]>([]) // the foods that still need "how much do you have?", the first one is open
  const [pick, setPick] = useState<{ q: string; /** the food on the list it is about */ to?: Food }>(), [scan, setScan] = useState(false)
  const [slot, setSlot] = useState<string>(), [typed, setTyped] = useState<string>(), [size, setSize] = useState<PlateSize>('plan'), [only, setOnly] = useState(false)
  const [made, setMade] = useState<{ plates: Plate[]; matches: Match[]; want: number; slot: string }>(), [k, setK] = useState(0)
  const [change, setChange] = useState<string>(), [open, setOpen] = useState<Match>()
  const result = useRef<HTMLDivElement>(null)

  const stock = stockOf(food), { out, season } = sortStock(stock, p), spice = new Set(season.map((x) => x.food.id)), why = new Map(out.map((x) => [x.food.id, x.why]))
  const own = [...food.recipes.map(recipeFood), ...food.products], before = againFoods(food, p).filter((f) => !stock.some((s) => s.food.id === f.id)).slice(0, 10)
  // the meal that is closest to now and not eaten yet
  const usual = mealTimes(meals.length, times.wake, times.sleep), free = meals.filter((m) => !eat.day.meals[m.id]), now = nowMins(new Date())
  const near = meals.map((m, i) => ({ m, far: Math.abs(minsOf(usual[i]) - now) })).filter((x) => free.includes(x.m)).sort((a, b) => a.far - b.far)[0]?.m.id ?? ''
  const at = slot !== undefined && (slot === '' || free.some((m) => m.id === slot)) ? slot : near, meal = meals.find((m) => m.id === at)
  const plan = meal ?? { kcal: Math.round(Math.min(...meals.map((m) => m.kcal)) / 2 / 10) * 10, protein: Math.round(Math.min(...meals.map((m) => m.protein)) / 2) }
  const kcal = hide ? Math.round(plan.kcal * SIZES[size].times) : Number(typed ?? plan.kcal), okay = kcal >= LEAST && kcal <= MOST_KCAL

  const keep = (f: FoodState, x: Food): FoodState => (byId.has(x.id) || f.products.some((y) => y.id === x.id) || f.recipes.some((r) => recipeFood(r).id === x.id) ? f : saveProduct(f, x))
  const fresh = () => { setMade(undefined); setK(0); setChange(undefined) }
  const addText = () => {
    const { found, which: kinds } = readHave(text, own)
    setFood((f) => found.reduce((g, s) => putHave(g, haveOf(s)), f))
    setAsk((a) => [...a, ...sortStock(found, p).use.filter((s) => !s.grams && !a.includes(s.food.id)).map((s) => s.food.id)]); setWhich(kinds); setText(''); fresh()
  }
  /** it was one on the list without numbers: it gets them, and keeps its name */
  const like = (to: Food, f: Food) => { setFood((s) => countLike(keep(s, f), to, f)); setAsk((a) => [to.id, ...a.filter((x) => x !== to.id)]); setPick(undefined); setScan(false); fresh() }
  const put = (f: Food) => { if (pick?.to) return like(pick.to, f); setFood((s) => putHave(keep(s, f), { id: f.id })); setAsk((a) => [f.id, ...a.filter((x) => x !== f.id)]); setWhich([]); setPick(undefined); setScan(false); fresh() }
  const drop = (id: string) => { setFood((f) => dropHave(f, id)); setAsk((a) => a.filter((x) => x !== id)); fresh() }
  const done = (id: string) => setAsk((a) => a.filter((x) => x !== id))

  const make = () => {
    if (!okay) return
    const want = { kcal, protein: proteinFor(kcal, plan), slot: at || 'snack', goal: p.goal }
    setAsk([]); setChange(undefined); setK(0)
    setMade({ plates: makePlates(stock, want, p, only).filter((x) => plateSafe(x, p)), matches: lib && !only ? matchMeals(lib.meals, stock, want, p, food) : [], want: kcal, slot: at })
    window.setTimeout(() => result.current?.scrollIntoView({ block: 'start' }), 50)
  }
  const plate = made?.plates[k], total = plate && mealTotal(asLines(plate.lines)), gap = plate && total && gapText(total, made.want, hide)
  const edit = (lines: Plate['lines']) => setMade((m) => m && { ...m, plates: m.plates.map((x, i) => (i === k ? { ...x, lines } : x)) })
  const buy = plate?.lines.filter((l) => l.add) ?? [], after = eaten(eat.day).kcal + (total?.kcal ?? 0), made4 = meals.find((m) => m.id === made?.slot)
  const amount = (f: Food, g: number) => withAmount(plainFood(f), g, food.measures[plainFood(f).id], units).slice(plainFood(f).name.slice(0, 60).length + 2)

  const ate = () => {
    if (!plate || !total || !plate.lines.length) return
    // under 18 only the words are kept, and the meal counts as the one in the plan
    const e = minor ? { kcal: made4?.kcal ?? 0, protein: made4?.protein ?? 0, fiber: made4?.fiber ?? 0, produce: made4?.produce ?? 0 } : total
    setFood((f) => used(plate.lines.reduce((g, l) => remember(g, plainFood(l.food).id, l.grams), logMeal(f, date, made!.slot || undefined, { ...e, what: plateName(plate.lines) }, Date.now())), plate.lines))
    toast(`${made4?.name ?? 'Snack'} saved. Enjoy!`); nav('/eat')
  }
  const row = 'flex flex-wrap gap-2'
  return (
    <Screen title="Make a meal" subtitle="From the food you have, to fit your plan." action={<LinkButton to="/eat?part=meals" size="sm" icon="back">Eat</LinkButton>}>
      <Card help="make-meal">
        <form className="space-y-3" onSubmit={(e) => { e.preventDefault(); if (text.trim().length > 1) addText() }}>
          <Field label={stock.length ? 'What else do you have?' : 'What food do you have?'} hint="One line is fine. You can also talk: tap the microphone on your keyboard.">
            <textarea rows={2} maxLength={400} className={`${inputCls} py-3`} placeholder="Chicken, rice, 4 eggs and broccoli" value={text} onChange={(e) => setText(e.target.value)} />
          </Field>
          <Button type="submit" block variant={stock.length ? 'secondary' : 'primary'} disabled={text.trim().length < 2}>Add to my list</Button>
        </form>
        <div className="mt-3 grid grid-cols-[repeat(auto-fit,minmax(min(100%,8rem),1fr))] gap-2"><Button variant="secondary" icon="barcode" onClick={() => setScan(true)}>Scan</Button><Button variant="secondary" icon="plus" onClick={() => setPick({ q: '' })}>Search</Button></div>
        {which.length > 0 && <p role="status" className="mt-3 text-sm font-semibold">Which {which.map((x) => x.toLowerCase()).join(' and ')} do you have? Type its whole name, so we do not guess.</p>}
        {before.length > 0 && !stock.length && <div className="mt-4"><p className="mb-2 text-sm font-semibold">You had these before. Do you have any now?</p><div className={row}>{before.map((f) => <Chip key={f.id} on={false} onClick={() => put(f)}>{f.name.replace(/,.*$/, '')}</Chip>)}</div></div>}
      </Card>

      {stock.length > 0 && (
        <Card className="py-2!">
          <h2 className="pt-2 font-bold">What you have</h2>
          <ul aria-label="What you have" className="divide-y divide-line">
            {stock.map(({ food: f, grams }) => {
              const blank = !!f.noKcal && !spice.has(f.id), base = plainFood(f), close = f.unknown && ask[0] === f.id ? likeThis(f.name, own) : undefined, size = !why.has(f.id) && !spice.has(f.id)
              return (
                <li key={f.id} className="py-2">
                  <div className="flex items-start gap-2">
                    <button className="min-h-11 min-w-0 flex-1 text-left" aria-label={size ? `How much ${f.name} you have` : `About ${f.name}`} aria-expanded={ask[0] === f.id} onClick={() => setAsk((a) => (a[0] === f.id ? a.slice(1) : [f.id, ...a.filter((x) => x !== f.id)]))}>
                      <span className="block break-words font-semibold">{f.name}</span>
                      {f.as && !f.noKcal && <span className="block text-sm text-muted">Counted like {f.as}</span>}
                      <span className="block text-sm text-muted">{blank ? 'Not counted yet.' : spice.has(f.id) ? 'We season with it.' : why.has(f.id) ? `Left out. ${why.get(f.id)}` : grams ? amount(f, grams) : 'Plenty'} <span className="font-semibold text-accent">{blank ? 'See why' : size ? 'Change' : 'What is it?'}</span></span>
                      <FoodAllergy food={f} />
                      {f.unknown && hasAllergy(p) && <span className="block text-sm font-semibold">We can not check it for your allergies. Read the label.</span>}
                    </button>
                    <button aria-label={`Remove ${f.name}`} className="flex size-11 shrink-0 items-center justify-center text-muted" onClick={() => drop(f.id)}><Icon name="x" size={18} /></button>
                  </div>
                  {ask[0] === f.id && (
                    <div className="mb-1 mt-1 space-y-3 rounded-2xl bg-surface2 p-3">
                      <FoodGuide food={f} />
                      {blank && <>
                        <p className="text-sm">{why.get(f.id)} Find it once, and it keeps the name you typed.</p>
                        <div className="grid gap-2">{close && <Button size="sm" onClick={() => like(f, close)}>Count it like {close.name.replace(/,.*$/, '').toLowerCase()}</Button>}<Button size="sm" variant="secondary" onClick={() => setPick({ q: f.name, to: f })}>Look it up</Button></div>
                      </>}
                      {size && <>
                        {f.about && !hide && <p className="text-sm text-muted">Its calories are an estimate, worked out from what usually goes in it.</p>}
                        <HowMuch food={base} grams={grams ?? f.grams} label="How much do you have?" most={10000} onGrams={(g) => { setFood((s) => putHave(s, { id: f.id, grams: g })); setMade(undefined) }} />
                        <div className="grid grid-cols-2 gap-2"><Button size="sm" variant="secondary" onClick={() => { setFood((s) => putHave(s, { id: f.id })); setMade(undefined); done(f.id) }}>I have plenty</Button><Button size="sm" onClick={() => { if (!grams) setFood((s) => putHave(s, { id: f.id, grams: f.grams })); setMade(undefined); done(f.id) }}>That is it</Button></div>
                      </>}
                    </div>
                  )}
                </li>
              )
            })}
          </ul>
          {ask.length > 1 && <Button size="sm" variant="ghost" block onClick={() => setAsk([])}>I have plenty of the rest</Button>}
        </Card>
      )}

      {stock.length > 0 && (
        <Card>
          <p className="font-semibold" id="make-which">Which meal is it for?</p>
          <div role="group" aria-labelledby="make-which" className={`mt-2 ${row}`}>{free.map((m) => <Chip key={m.id} on={at === m.id} onClick={() => { setSlot(m.id); setTyped(undefined); fresh() }}>{m.name}</Chip>)}<Chip on={at === ''} onClick={() => { setSlot(''); setTyped(undefined); fresh() }}>A snack or extra</Chip></div>
          <div className="mt-4">{hide ? (
            <><p className="mb-2 font-semibold" id="make-size">How big?</p><div role="group" aria-labelledby="make-size" className={row}>{(Object.keys(SIZES) as PlateSize[]).map((x) => <Chip key={x} on={size === x} onClick={() => { setSize(x); fresh() }}>{SIZES[x].label}</Chip>)}</div></>
          ) : (
            <Field label="How many calories?" hint={okay ? `Your plan has about ${plan.kcal.toLocaleString()} for ${meal ? meal.name.toLowerCase() : 'this'}. Type any number.` : `Type a number from ${LEAST} to ${MOST_KCAL.toLocaleString()}.`}><input className={inputCls} inputMode="numeric" maxLength={4} value={typed ?? String(plan.kcal)} onFocus={(e) => e.target.select()} onChange={(e) => { setTyped(e.target.value.replace(/\D/g, '')); fresh() }} /></Field>
          )}</div>
          <label className="mt-3 flex min-h-11 items-center justify-between gap-3 font-semibold"><span>Only use what I have</span><input type="checkbox" className="size-6 shrink-0 accent-[var(--color-accent)]" checked={only} onChange={(e) => { setOnly(e.target.checked); fresh() }} /></label>
          <Button size="lg" block className="mt-3" disabled={!okay} onClick={make}>Make my meal</Button>
        </Card>
      )}

      {made && <div ref={result} role="status" className="scroll-mt-4 empty:hidden">{!made.plates.length && <Card><h2 className="font-bold">We need a bit more to work with</h2><p className="mt-1 text-sm">{only ? 'Add another food you have, or switch off "Only use what I have".' : 'Add a main food you have, such as rice, bread, beans or potatoes.'}</p></Card>}</div>}
      {made && plate && total && (
        <Card tone="hero">
          <p className="text-xs font-semibold uppercase tracking-widest text-muted">{made4?.name ?? 'Snack'} from what you have</p>
          <h2 className="mt-1 break-words text-xl font-extrabold">{plateName(plate.lines)}</h2>
          {!hide && <p className="mt-1 font-semibold tabular-nums">{total.kcal.toLocaleString()} kcal, {total.protein} g protein</p>}
          {gap && <p className="mt-1 text-sm">{gap}</p>}
          <ul aria-label="What goes in" className="mt-3 divide-y divide-line">
            {plate.lines.map((l) => (
              <li key={l.food.id} className="py-2">
                <div className="flex items-start gap-2">
                  <button className="min-h-11 min-w-0 flex-1 text-left" aria-label={`Change ${l.food.name}`} onClick={() => setChange(change === l.food.id ? undefined : l.food.id)}>
                    <span className="block break-words font-semibold">{l.food.name} {l.add && <Badge tone="accent">To add</Badge>}</span>
                    <span className="block text-sm text-muted">{amount(l.food, l.grams)}{!hide && `, ${Math.round((l.food.per.kcal * l.grams) / 100).toLocaleString()} kcal`} <span className="font-semibold text-accent">Change</span></span>
                  </button>
                  {plate.lines.length > 1 && <button aria-label={`Leave out ${l.food.name}`} className="flex size-11 shrink-0 items-center justify-center text-muted" onClick={() => { edit(plate.lines.filter((x) => x !== l)); setChange(undefined) }}><Icon name="x" size={18} /></button>}
                </div>
                {change === l.food.id && <div className="mb-1 mt-1 rounded-2xl bg-surface2 p-3"><HowMuch food={plainFood(l.food)} grams={l.grams} label="How much goes in?" onGrams={(g) => edit(plate.lines.map((x) => (x === l ? { ...x, grams: g } : x)))} /><Button size="sm" block className="mt-3" onClick={() => setChange(undefined)}>Done</Button></div>}
              </li>
            ))}
          </ul>
          <h3 className="mt-3 font-bold">How to make it</h3>
          <ol className="mt-1 list-decimal space-y-1.5 pl-5 text-sm">{plateSteps(plate, seasonFor(season, plate.lines)).map((s) => <li key={s}>{stepText(s, units)}</li>)}</ol>
          {plate.lines.some((l) => /^(?:protein|fish|grain)$/.test(l.food.cat) && !/raw|dry/.test(l.food.name)) && <p className="mt-2 text-sm text-muted">Measure meat, fish, rice and pasta after cooking, unless the name says raw or dry.</p>}
          {hasAllergy(p) && <p className="mt-2 text-sm font-semibold">We left out {avoidText(p)}. We can miss things, so read every label.</p>}
          {!hide && <p className="mt-3 text-sm">With this you are at <b>{Math.round(after).toLocaleString()} of {eat.target.kcal.toLocaleString()} kcal</b> today. {standing(p.goal, after, eat.target.kcal)}</p>}
          <div className="mt-4 grid gap-2">
            <Button block icon="check" onClick={ate}>I ate this</Button>
            {made.plates.length > 1 && <Button block variant="secondary" onClick={() => { setK((k + 1) % made.plates.length); setChange(undefined) }}>Show me another one</Button>}
            {buy.length > 0 && <Button block variant="secondary" onClick={() => { setFood((f) => addShopping(f, buy.map((l) => ({ name: l.food.name.replace(/,.*$/, ''), amount: Math.round(l.grams), unit: 'g' as const })))); toast('Added to your shopping list.') }}>Put what I need on my shopping list</Button>}
            {!minor && <Button block variant="ghost" onClick={() => { const name = plateName(plate.lines).slice(0, 60); setFood((f) => ({ ...f, recipes: [{ id: newId(), name, serves: 1, items: plate.lines.map((l) => ({ ...itemFrom(plainFood(l.food), l.grams), ...(l.food.as ? { name: `${l.food.name} (${l.food.as})`.slice(0, 80) } : {}) })) }, ...f.recipes].slice(0, 200) })); toast('Saved in My recipes.') }}>Save in My recipes</Button>}
          </div>
          <Why>{hide ? 'The size follows the meal in your plan. We start with a protein food, because that builds muscle, and add energy, fruit or vegetables around it.' : `${aimText(p.goal)} We aim for ${made.want.toLocaleString()} kcal and about ${proteinFor(made.want, meals.find((m) => m.id === made.slot) ?? plan)} g protein, the share of this meal in your plan. The numbers come from the USDA food list, or from the label you scanned.${plate.lines.some((l) => l.food.about) ? ' For a sauce that is a mix they are an estimate, worked out from its parts.' : ''}`}</Why>
        </Card>
      )}
      {made && made.matches.length > 0 && (
        <div>
          <SectionTitle>Or cook one of our meals</SectionTitle>
          <Card className="py-2!"><ul aria-label="Our meals with what you have" className="divide-y divide-line">{made.matches.map((x) => (
            <li key={x.m.id} className="py-2">
              <button className="min-h-11 w-full text-left" onClick={() => setOpen(x)}>
                <span className="block break-words font-semibold">{x.m.name}</span>
                <span className="block text-sm text-muted">{x.m.mins} min{x.n !== 1 && `, ${servingsText(x.n)}`}{!hide && `, ${Math.round(x.m.kcal * x.n).toLocaleString()} kcal, ${Math.round(x.m.protein * x.n)} g protein`}</span>
                <span className="block text-sm">{x.need.length ? `You still need ${x.need.join(' and ')}.` : 'You have all the main things.'}{x.low.length > 0 && ` Check that you have enough ${x.low.join(' and ')}.`}</span>
              </button>
              {x.need.length > 0 && <Button size="sm" variant="secondary" className="mt-1" aria-label={`Put what ${x.m.name} needs on my list`} onClick={() => { setFood((f) => addShopping(f, x.need.map((name) => ({ name })))); toast('Added to your shopping list.') }}>Add to shopping list</Button>}
            </li>
          ))}</ul></Card>
          <p className="mt-2 text-sm text-muted">We count on basics such as oil, salt and spices. Tap a meal for the whole recipe.</p>
        </div>
      )}
      {pick !== undefined && <PickFood key={pick.to?.id ?? ''} first={pick.q} p={p} hide={hide} onClose={() => setPick(undefined)} onPick={put} />}
      {scan && <ScanSheet hide={hide} onClose={() => setScan(false)} onFood={put} />}
      {open && <DishSheet d={open.m} p={p} date={date} hide={hide} make={open.n} onClose={() => setOpen(undefined)} plan={{ eat: () => { const s = made4 ?? { id: 'snack', ...plan, name: 'Snack', fiber: 0, produce: 0 }; setFood((f) => (made4 ? eatPick(f, date, s, pickOf(open.m, open.n), p, Date.now()) : logMeal(f, date, undefined, { kcal: minor ? 0 : Math.round(open.m.kcal * open.n), protein: minor ? 0 : Math.round(open.m.protein * open.n), what: open.m.name }, Date.now()))); nav('/eat') } }} />}
    </Screen>
  )
}
