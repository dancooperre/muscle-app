import { useState } from 'react'
import { Navigate, useLocation, useNavigate, useSearchParams } from 'react-router-dom'
import { AddPicker, MadeIt } from '../components/AddOns'
import { FoodAllergy } from '../components/Allergy'
import HowMuch from '../components/HowMuch'
import Icon from '../components/Icon'
import PickFood from '../components/PickFood'
import { ScanSheet } from '../components/ScanFood'
import { Button, Card, Chip, Field, LinkButton, Screen, Segmented, Why, inputCls } from '../components/ui'
import { aimText, minsOf, nowMins, standing } from '../lib/dayline'
import { againFoods } from '../lib/again'
import { asksFor, kindFor } from '../lib/addons'
import { eaten, hadPowder, logMeal, newId, remember } from '../lib/food'
import { flows, menuOf, sameDish } from '../lib/menu'
import { isTime } from '../lib/freetime'
import { allWays, withAmount } from '../lib/howmuch'
import { overLimit } from '../lib/madeshake'
import { mealName, mealScoops, mealTotal, readMeal, saidOf, textScoops, type MealLine } from '../lib/mealtext'
import { itemFrom, recipeFood } from '../lib/recipe'
import { DEFAULT_REMIND, mealTimes } from '../lib/reminders'
import { powderCap } from '../lib/shakes'
import { hhmm } from '../lib/sleep'
import { teenLook } from '../lib/teenscan'
import { toast } from '../lib/toast'
import type { Profile } from '../lib/types'
import { useEat } from '../lib/useEat'
import { addDays, parseYmd, ymd } from '../lib/week'
import { isComplete, useStore } from '../store'
import type { Food } from '../data/foods'

export default function MealLog() {
  const profile = useStore((s) => s.profile)
  return isComplete(profile) ? <Log p={profile} /> : <Navigate to="/quiz" replace />
}

/** Any meal, in their own words: we look up the food, they fix what is off, and it goes on the line of the day. */
function Log({ p }: { p: Profile }) {
  const { food, setFood, units, planner } = useStore()
  const nav = useNavigate(), here = useLocation(), [params] = useSearchParams(), extra = params.has('extra')
  const today = ymd(new Date()), [day, setDay] = useState<'today' | 'yesterday'>('today')
  const date = day === 'today' ? today : ymd(addDays(parseYmd(today), -1))
  const eat = useEat(p, date), { minor, hide, meals } = eat, times = { ...DEFAULT_REMIND, ...planner.times }
  const [time, setTime] = useState(() => hhmm(nowMins(new Date())))
  const [text, setText] = useState(''), [lines, setLines] = useState<MealLine[]>([])
  const [slot, setSlot] = useState<string | undefined>(extra ? '' : params.get('slot') ?? undefined) // '' means extra food, undefined that we picked it from the time
  const [scan, setScan] = useState(false), [no, setNo] = useState<string>(), [much, setMuch] = useState<number>() // the line that asks how much
  const [pick, setPick] = useState<number>(), [keep, setKeep] = useState(false), [name, setName] = useState('')

  // the meal closest to this time that has nothing logged in it yet
  const usual = mealTimes(meals.length, times.wake, times.sleep), free = meals.filter((m) => !eat.day.meals[m.id]?.what)
  const near = meals.map((m, k) => ({ m, far: Math.abs(minsOf(usual[k]) - minsOf(time)) })).filter((x) => x.far <= 120 && free.includes(x.m)).sort((a, b) => a.far - b.far)[0]?.m.id ?? ''
  const at = slot !== undefined && (slot === '' || free.some((m) => m.id === slot)) ? slot : near, meal = meals.find((m) => m.id === at)
  const plan = menuOf(food), planned = at && !flows(plan, date) ? plan.days[date]?.[at] : undefined
  const own = [...food.recipes.map(recipeFood), ...food.products]
  const had = againFoods(food, p).filter((f) => f.plants === undefined) // recipes have their own row
  const total = mealTotal(lines), open = lines.filter((l) => !l.food && !l.own).length
  // our estimate for this meal goes away when they log the real one
  const before = eaten(eat.day).kcal - (at ? eat.day.meals[at]?.kcal ?? 0 : 0), after = before + total.kcal
  const change = (k: number, l?: MealLine) => setLines((x) => (l ? x.map((y, i) => (i === k ? l : y)) : x.filter((_, i) => i !== k)))
  const add = () => { const got = readMeal(text, own); if (!got.length) return; setMuch(undefined); setLines((l) => [...l, ...got]); setText('') }
  // what they pick or scan is on the list right away, and the next question is how much
  const put = (k: number, f: Food) => { const l = { text: f.name, food: f, grams: food.usual[f.id] ?? f.grams }; if (k < 0) setLines((x) => [...x, l]); else change(k, l); setMuch(k < 0 ? lines.length : k); setPick(undefined); setScan(false); setNo(undefined) }
  const scanned = (f: Food) => { const stop = minor ? teenLook(f, p).stop : undefined; if (stop) { setScan(false); setNo(`${f.name}: ${stop}`) } else put(-1, f) }
  // one question at a time: the first food that says too little and was not answered yet
  const [answered, setAnswered] = useState<string[]>([]), quit = (t: string) => setAnswered((l) => [...l, t])
  const names = minor && text.trim().length > 2 && asksFor(text) ? [text.trim(), ...lines.map(saidOf)] : lines.map(saidOf)
  const about = names.find((t, k) => names.indexOf(t) === k && !answered.includes(t) && (asksFor(t) || lines.some((l) => saidOf(l) === t && l.own))), kind = about === undefined ? undefined : kindFor(about)
  const mixed = lines.find((l) => l.text === about && !l.on && !l.dish), onIt = lines.filter((l) => l.on === about && !!l.food)
  const top = (f: Food, g: number) => {
    const mine = lines.map((l, i) => (saidOf(l) === about ? i : -1)).filter((i) => i >= 0), at = mine.length ? mine[mine.length - 1] + 1 : lines.length
    setMuch(undefined); setLines((l) => [...l.slice(0, at), { text: f.name, food: f, grams: g, on: about }, ...l.slice(at)])
  }
  // any powder in this meal counts for the scoops of the day, also when it is only in their words
  const scoops = mealScoops(lines) + (minor ? textScoops(text) : 0), over = overLimit(food, date, scoops, p)
  const ready = minor ? text.trim().length > 1 || lines.length > 0 : lines.length > 0 && !open && (!keep || !!name.trim())

  const save = () => {
    if (!ready) return
    const when = parseYmd(date); when.setMinutes(minsOf(time))
    const stamp = day === 'today' ? Math.min(Date.now(), when.getTime()) : when.getTime()
    const what = (minor ? [text.trim().replace(/\s+/g, ' '), ...lines.flatMap((l) => (l.food ? [withAmount(l.food, l.grams, food.measures[l.food.id], units)] : []))].filter(Boolean).join(', ') : mealName(lines)).slice(0, minor ? 160 : 80)
    // under 18 only the words are kept: the meal counts as a normal one and no numbers are shown
    const e = minor ? { kcal: meal?.kcal ?? 0, protein: meal?.protein ?? 0, fiber: meal?.fiber ?? 0, produce: meal?.produce ?? 0 } : total
    setFood((f) => {
      const g = lines.reduce((x, l) => (l.food ? remember(x, l.food.id, l.grams) : x), logMeal(f, date, at || undefined, { ...e, ...(scoops > 0 ? { powder: scoops } : {}), what }, stamp))
      return keep && !minor ? { ...g, recipes: [{ id: newId(), name: name.trim().slice(0, 60), serves: 1, items: lines.flatMap((l) => (l.food && !l.own ? [itemFrom(l.food, l.grams)] : [])) }, ...g.recipes].slice(0, 200) } : g
    })
    toast(`${meal?.name ?? (extra ? 'Snack' : 'Meal')} saved.${hide ? '' : ` ${total.kcal.toLocaleString()} kcal. ${day === 'today' ? standing(p.goal, after, eat.target.kcal) : ''}`}${over ? ` ${over}` : ''}`.trim())
    if (here.key === 'default') nav('/eat', { replace: true }); else nav(-1)
  }

  return (
    <Screen title={extra ? 'Log a snack or dessert' : 'Log a meal'} subtitle={extra ? 'Anything you ate between your meals.' : 'Anything you ate, also when it was not in your plan.'} action={<LinkButton to="/eat" size="sm" icon="back">Eat</LinkButton>}>
      <Card help="meal">
        <form className="space-y-3" onSubmit={(e) => { e.preventDefault(); if (minor) save(); else add() }}>
          <Field label={lines.length ? 'Anything else?' : 'What did you eat?'} hint={minor ? 'In your own words. You can also talk: tap the microphone on your keyboard.' : 'One line is fine. You can also talk: tap the microphone on your keyboard.'}>
            <textarea rows={lines.length ? 2 : 3} maxLength={400} className={`${inputCls} py-3`} placeholder={extra ? '2 cookies and a scoop of ice cream' : '2 eggs, toast with butter and a banana'} value={text} onChange={(e) => setText(e.target.value)} />
          </Field>
          {!minor && <Button type="submit" block variant={lines.length ? 'secondary' : 'primary'} disabled={text.trim().length < 2}>Look it up</Button>}
        </form>
        {!minor && !lines.length && food.recipes.length > 0 && <div className="mt-3 flex flex-wrap gap-2">{food.recipes.slice(0, 6).map((r) => <Chip key={r.id} on={false} onClick={() => { const f = recipeFood(r); setLines((l) => [...l, { text: r.name, food: f, grams: f.grams }]) }}>{r.name}</Chip>)}</div>}
        {!lines.length && <Button block variant="secondary" className="mt-3" icon="barcode" onClick={() => setScan(true)}>Scan a package</Button>}
        {!lines.length && had.length > 0 && <div className="mt-4"><p className="mb-2 text-sm font-semibold">You had these before</p><div className="flex flex-wrap gap-2">{had.slice(0, 12).map((f) => <Chip key={f.id} on={false} onClick={() => put(-1, f)}>{f.name.replace(/,.*$/, '')}</Chip>)}</div></div>}
        {no && <p role="status" className="mt-3 text-sm font-semibold">{no}</p>}
      </Card>

      {lines.length > 0 && (
        <Card className="py-2!">
          <h2 className="pt-2 font-bold">What we found</h2>
          <ul className="divide-y divide-line">
            {lines.map((l, k) => {
              const f = l.food
              return (
                <li key={k} className="py-2">
                  <div className="flex items-start gap-2">
                    <button className="min-h-11 min-w-0 flex-1 text-left" disabled={minor} onClick={() => setPick(k)}>
                      <span className={f ? 'block break-words font-semibold' : 'block break-words font-semibold text-accent'}>{f?.name ?? (l.own ? l.text : `Find "${l.text}"`)}</span>{l.on && <span className="block text-sm font-semibold text-accent">On {/^(?:an?|the|my|\d|two|three|four|some)\b/i.test(l.on) ? '' : 'the '}{l.on}</span>}{l.own && <span className="block text-sm text-muted">Your own. Only what you put in it counts.</span>}
                      {(!f || l.guess) && !l.own && <span className="block text-sm text-muted">{f ? `Our best guess for "${l.text}". Tap to change.` : 'Not in our list yet. Tap to look it up.'}</span>}
                      {f && <FoodAllergy food={f} />}{f && !hide && !l.own && <span className="block text-sm text-muted">{Math.round((f.per.kcal * l.grams) / 100).toLocaleString()} kcal, {Math.round((f.per.protein * l.grams) / 100)} g protein</span>}
                    </button>
                    <button aria-label={`Remove ${f?.name ?? l.text}`} className="flex size-11 shrink-0 items-center justify-center text-muted" onClick={() => { change(k); setMuch(undefined) }}><Icon name="x" size={18} /></button>
                  </div>
                  {!f && !l.own && <Button size="sm" variant="secondary" className="mb-1" onClick={() => { change(k, { ...l, own: true }); setAnswered((x) => x.filter((t) => t !== l.text)) }}>Say what was in it</Button>}
                  {f && !l.own && (much === k ? <div className="mb-1 mt-1 rounded-2xl bg-surface2 p-3"><HowMuch food={f} grams={l.grams} onGrams={(g) => change(k, { ...l, grams: g })} /><Button size="sm" block className="mt-3" onClick={() => setMuch(undefined)}>Done</Button></div>
                    : <button className="min-h-11 w-full text-left text-sm" onClick={() => setMuch(k)} aria-label={`How much ${f.name}`}><span className="font-semibold">{allWays(f, l.grams).slice(0, 3).join(' · ')}</span> <span className="font-semibold text-accent">Change</span></button>)}
                </li>
              )
            })}
          </ul>
          {!minor && <Button variant="ghost" size="sm" block icon="plus" onClick={() => setPick(-1)}>Search for a food</Button>}
          <Button variant="ghost" size="sm" block icon="barcode" onClick={() => setScan(true)}>Scan a package</Button>
        </Card>
      )}

      {about !== undefined && kind && (
        <Card tone="hero" help="add-ons">
          <h2 className="break-words text-lg font-bold leading-snug">{kind.ask}</h2>
          <p className="mb-3 mt-1 break-words text-sm">You wrote “{about.slice(0, 60)}”. Tap what else it had, or scan each one, and we add it.</p>
          <AddPicker kind={kind} p={p} hide={hide} times={lines.find((l) => l.dish === about)?.times ?? 1} have={lines.filter((l) => saidOf(l) === about).flatMap((l) => l.food?.name ?? [])} left={powderCap(p) - hadPowder(food, date) - scoops} onAdd={top} />
          {kind.mix && !hide && mixed?.food && onIt.length > 0 && <div className="mt-3"><MadeIt on={!!mixed.own} onChange={(on) => setLines((l) => l.map((x) => { if (x !== mixed) return x; const { own: _, ...y } = x; return on ? { ...y, own: true } : y }))} /></div>}
          <Button block className="mt-3" variant={onIt.length ? 'primary' : 'secondary'} onClick={() => quit(about)}>{onIt.length ? 'That was all' : 'Nothing else'}</Button>
        </Card>
      )}
      {(minor || lines.length > 0) && (
        <Card>
          <p className="font-semibold" id="which-meal">Which meal was it?</p>
          <div role="group" aria-labelledby="which-meal" className="mt-2 flex flex-wrap gap-2">{free.map((m) => <Chip key={m.id} on={at === m.id} onClick={() => setSlot(m.id)}>{m.name}</Chip>)}<Chip on={at === ''} onClick={() => setSlot('')}>A snack, dessert or extra</Chip></div>
          {planned && !sameDish(minor ? text : mealName(lines), planned.name) && <p className="mt-2 text-sm text-muted">Your plan had {planned.name}. This takes its place, and your shopping list follows.</p>}
          {!hide && at && eat.day.meals[at] && <p className="mt-2 text-sm text-muted">You ticked {meal?.name.toLowerCase()} already. This takes the place of our estimate, so nothing counts twice.</p>}
          <div className="mt-4"><Segmented label="Which day" value={day} onChange={(d) => { setDay(d); setSlot(undefined) }} options={[{ v: 'today', label: 'Today' }, { v: 'yesterday', label: 'Yesterday' }]} /></div>
          <div className="mt-3"><Field label="What time?"><input type="time" className={inputCls} value={time} onChange={(e) => { if (isTime(e.target.value)) setTime(e.target.value) }} /></Field></div>
        </Card>
      )}

      {!hide && lines.length > 0 && (
        <Card tone="hero">
          <p className="text-3xl font-extrabold tabular-nums">{total.kcal.toLocaleString()} kcal</p><p className="text-sm text-muted">{total.protein} g protein in this meal</p>
          <p className="mt-3 text-sm">With this you are at <b>{Math.round(after).toLocaleString()} of {eat.target.kcal.toLocaleString()} kcal</b>. {standing(p.goal, after, eat.target.kcal)}</p>
          <Why>{aimText(p.goal)} The numbers come from the USDA food list, or from the product you picked. Portions are a guess until you change them.</Why>
        </Card>
      )}
      {!minor && lines.length > 0 && (
        <div>
          <label className="flex min-h-11 items-center justify-between gap-3 font-semibold"><span>I eat this often, save it for next time</span><input type="checkbox" className="size-6 shrink-0 accent-[var(--color-accent)]" checked={keep} onChange={(e) => { setKeep(e.target.checked); if (!name) setName(mealName(lines).slice(0, 60)) }} /></label>
          {keep && <Field label="Name"><input className={inputCls} maxLength={60} value={name} onChange={(e) => setName(e.target.value)} /></Field>}
        </div>
      )}
      {over && <p role="status" className="text-sm font-semibold">{over}</p>}
      {open > 0 && <p className="text-sm text-muted">{open === 1 ? 'One thing still needs' : `${open} things still need`} a food. Tap it to look it up, or remove it.</p>}
      {(minor || lines.length > 0) && <Button size="lg" block disabled={!ready} onClick={save}>{at ? 'Save this meal' : 'Save this'}</Button>}
      {pick !== undefined && <PickFood key={pick} first={pick < 0 ? '' : lines[pick]?.text ?? ''} p={p} hide={hide} onClose={() => setPick(undefined)} onPick={(f) => put(pick, f)} />}
      {scan && <ScanSheet hide={hide} onClose={() => setScan(false)} onFood={scanned} />}
    </Screen>
  )
}
