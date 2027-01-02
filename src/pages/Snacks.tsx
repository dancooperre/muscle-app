import { Fold } from '../components/Simple'
import { hasBack, STEP } from '../lib/simple'
import { useMemo, useState } from 'react'
import { Navigate, useNavigate, useSearchParams } from 'react-router-dom'
import { FoodAllergy } from '../components/Allergy'
import { DishCard, DishGrid, DishSheet, useLibrary } from '../components/Dish'
import { Plus } from '../components/EatAgain'
import FoodSheet from '../components/FoodSheet'
import { ScanSheet } from '../components/ScanFood'
import TeenFood from '../components/TeenFood'
import { FoodPieces } from '../components/HowMany'
import Logged from '../components/Logged'
import SomethingElse from '../components/SomethingElse'
import { amountOf, kcalLine, useAdded } from '../components/food'
import { Button, Card, LinkButton, Screen, SectionTitle, Segmented, Why, inputCls } from '../components/ui'
import type { Food } from '../data/foods'
import { againFoods, eatFood } from '../lib/again'
import { BITES, extrasOf, goodBites, grabList, sumOf, type Bite } from '../lib/bites'
import { standing } from '../lib/dayline'
import { isLiquid, searchFoods, suits } from '../lib/foods'
import { mealFor, pickMeals, sizeOf } from '../lib/library'
import { overWith } from '../lib/madeshake'
import { recipeFood } from '../lib/recipe'
import { teenLook } from '../lib/teenscan'
import { toast } from '../lib/toast'
import type { Profile } from '../lib/types'
import { useEat } from '../lib/useEat'
import { isComplete, useStore } from '../store'

export default function Snacks() {
  const profile = useStore((s) => s.profile)
  return isComplete(profile) ? <All p={profile} /> : <Navigate to="/quiz" replace />
}
const FEW = 8, PAGE = 12
const isBite = (v: string | null): v is Bite => !!v && v in BITES

/** Snacks and desserts: what is good right now, things to grab, things to make, and one tap to add what they ate. */
function All({ p }: { p: Profile }) {
  const { food, setFood, units } = useStore()
  const eat = useEat(p), { hide, minor, date } = eat, lib = useLibrary(), nav = useNavigate()
  const [params, setParams] = useSearchParams()
  const want = params.get('kind'), kind: Bite = isBite(want) ? want : 'all'
  const [q, setQ] = useState(''), [n, setN] = useState(PAGE), [every, setEvery] = useState(false)
  const [open, setOpen] = useState<Food>(), [scan, setScan] = useState(false)
  const [ask, setAsk] = useState<{ id: string; grams: number }>(), [other, setElse] = useState(false) // which one asks how much
  const { added, bump } = useAdded()
  const { likes, hidden, ideas, prices, money } = food
  const [first] = useState(likes) // a new star does not shuffle the cards while they look
  const [need] = useState(eat.target.protein - eat.had.protein) // and neither does adding a snack
  const find = q.trim()

  const all = useMemo(() => (lib ? pickMeals(lib.meals, p, { likes: first, hidden, ideas, prices, money }, find ? { q: find } : {}).filter((m) => ['snack', 'dessert'].includes(sizeOf(m))) : []), [lib, p, first, hidden, ideas, prices, money, find])
  const recipes = kind === 'all' ? all : all.filter((m) => sizeOf(m) === kind)
  const good = useMemo(() => goodBites(all, kind, p, need, new Date().getDate(), hide), [all, kind, p, need, hide])
  const okay = (f: Food) => suits(f, p) && !(minor && teenLook(f, p).stop)
  const own = [...food.recipes.map(recipeFood), ...food.products]
  const [before] = useState(() => againFoods(food, p).filter((f) => !isLiquid(f)).map((f) => f.id)) // what they had before comes first
  const theirs = food.products.filter((f) => before.includes(f.id) && (kind === 'all' ? f.cat === 'snack' || f.cat === 'sweet' : f.cat === (kind === 'dessert' ? 'sweet' : 'snack')))
  const grab = find ? searchFoods(find, p, own, 12).filter((f) => !minor || okay(f)) : [...theirs, ...grabList(kind, p)].filter(okay).map((f, i) => ({ f, i, had: before.indexOf(f.id) })).sort((a, b) => (a.had < 0 ? 999 : a.had) - (b.had < 0 ? 999 : b.had) || a.i - b.i).map((x) => x.f)
  const grams = (f: Food) => food.usual[f.id] ?? f.grams
  const done = (f: Food) => { bump(f.id); toast(`${f.name} added to today.`) }
  const add = (f: Food, g: number) => { const over = overWith(food, date, f, g, p); setFood((s) => eatFood(s, date, f, g, p, units, true)); setAsk(undefined); done(f); if (over) toast(`${f.name} added to today. ${over}`) }
  const extras = extrasOf(eat.day), sum = sumOf(extras)
  const asked = lib?.meals.find((m) => m.id === params.get('r')), dish = asked && (mealFor(asked, p) ?? asked)
  const here = (x: Record<string, string>) => new URLSearchParams({ ...(kind === 'all' ? {} : { kind }), ...x }).toString()
  const close = () => (hasBack() ? nav(-1) : nav(`/snacks?${here({})}`, { replace: true }))
  const look = (id: string) => nav(`/snacks?${here({ r: id })}`)

  return (
    <Screen title="Snacks and desserts" subtitle="Tap + when you eat one, and say how much" action={<LinkButton to="/eat" size="sm" icon="back">Eat</LinkButton>}>
      <Segmented label="What to show" value={kind} onChange={(k) => { setParams(k === 'all' ? {} : { kind: k }, { replace: true }); setN(PAGE); setEvery(false) }} options={(Object.keys(BITES) as Bite[]).map((v) => ({ v, label: BITES[v] }))} />
      <input type="search" aria-label="Search snacks and desserts" placeholder="What did you have?" className={inputCls} value={q} onChange={(e) => { setQ(e.target.value); setN(PAGE) }} />
      <div className="grid grid-cols-[repeat(auto-fit,minmax(min(100%,9rem),1fr))] gap-2"><Button variant="secondary" size="sm" icon="barcode" onClick={() => setScan(true)}>Scan a package</Button><Button variant="secondary" size="sm" icon="edit" onClick={() => setElse(true)}>Add something else</Button></div>

      {extras.length > 0 && !find && (
        <Card tone="hero" help="snacks-today">
          <h2 className="font-bold">Extra food today</h2>
          {!hide && <p className="mt-1 text-sm"><b>{sum.kcal.toLocaleString()} kcal, {sum.protein} g protein.</b> With your meals and shake you are at {Math.round(eat.had.kcal).toLocaleString()} of {eat.target.kcal.toLocaleString()} kcal. {standing(p.goal, eat.had.kcal, eat.target.kcal)}</p>}
          <ul className="mt-1 divide-y divide-line">{extras.map((x) => <Logged key={x.id} x={x} date={date} hide={hide} />)}</ul>
        </Card>
      )}

      {!find && good.length > 0 && (
        <section aria-label="Good for you today">
          <SectionTitle>Good for you today</SectionTitle>
          <DishGrid label="Good for you today">{good.map(({ m, why }) => <DishCard key={m.id} d={m} why={why} hide={hide} onOpen={() => look(m.id)} />)}</DishGrid>
          <Why>We look at your goal, what you like and how much protein today still needs. {minor ? 'Our own desserts have little added sugar.' : 'Our own desserts have at most 10 g of added sugar in a serving, the most the US dietary guidelines advise for one meal.'}</Why>
        </section>
      )}

      {grab.length > 0 && (
        <section aria-label="Grab one">
          <SectionTitle>{find ? 'Foods' : 'Grab one'}</SectionTitle>
          <Card className="py-2!">
            <ul className="divide-y divide-line">{(every || find ? grab : grab.slice(0, FEW)).map((f) => (
              <li key={f.id} className="py-1.5"><div className="flex items-center gap-2">
                <button className="min-h-14 min-w-0 flex-1 break-words text-left" onClick={() => setOpen(f)}><span className="block font-semibold">{f.name}</span><span className="block text-sm text-muted">{amountOf(f, grams(f), units)}{!hide && `, ${kcalLine(f, grams(f))}`}</span><FoodAllergy food={f} /></button>
                <Plus label={`Add ${f.name}`} n={added[f.id]} open={ask?.id === f.id} onClick={() => setAsk(ask?.id === f.id ? undefined : { id: f.id, grams: grams(f) })} /></div>
                {ask?.id === f.id && <div className="rise my-2 rounded-2xl bg-surface2 p-3"><FoodPieces food={f} grams={ask.grams} hide={hide} onGrams={(g) => setAsk({ id: f.id, grams: g })} /><Button block className="mt-3" icon="check" onClick={() => add(f, ask.grams)}>{isLiquid(f) ? 'I drank this' : 'I ate this'}</Button></div>}
              </li>
            ))}</ul>
            {!every && !find && grab.length > FEW && <Button variant="ghost" size="sm" block onClick={() => setEvery(true)}>Show all {grab.length}</Button>}
          </Card>
          <p className="mt-2 text-sm text-muted">Tap a name to see everything about it.</p>
          <Button block variant="secondary" className="mt-3" icon="edit" onClick={() => setElse(true)}>Not here? Add something else</Button>
        </section>
      )}

      {!lib && <p role="status" className="text-sm font-semibold">Loading recipes.</p>}
      {recipes.length > 0 && (
        STEP.parts && !find ? <Fold title="Make one" note={`${recipes.length} recipes`} icon="eat" keep={`snacks-${kind}`}>
          <DishGrid label="Recipes">{recipes.slice(0, n).map((m) => <DishCard key={m.id} d={m} hide={hide} onOpen={() => look(m.id)} onHide={() => toast(`${m.name} is off this list.`)} />)}</DishGrid>
          {recipes.length > n && <Button block variant="secondary" className="mt-3" onClick={() => setN(n + PAGE)}>Show more</Button>}
        </Fold> : <section aria-label="Make one">
          <SectionTitle>{find ? 'Recipes' : `Make one: ${recipes.length} recipes`}</SectionTitle>
          <DishGrid label="Recipes">{recipes.slice(0, n).map((m) => <DishCard key={m.id} d={m} hide={hide} onOpen={() => look(m.id)} onHide={() => toast(`${m.name} is off this list.`)} />)}</DishGrid>
          {recipes.length > n && <Button block variant="secondary" className="mt-3" onClick={() => setN(n + PAGE)}>Show more</Button>}
        </section>
      )}
      {find && lib && !grab.length && !recipes.length && <Card><p className="text-sm">We do not have that one yet.</p><Button block className="mt-3" icon="edit" onClick={() => setElse(true)}>Add “{find}”</Button></Card>}

      {dish && <DishSheet key={dish.id} d={dish} p={p} date={date} hide={hide} onClose={close} />}
      {open && (minor ? <TeenFood food={open} p={p} date={date} onClose={() => setOpen(undefined)} /> : <FoodSheet food={open} p={p} date={date} hide={hide} onClose={() => setOpen(undefined)} onAdded={done} />)}
      {other && <SomethingElse first={find} sweet={kind === 'dessert'} p={p} date={date} hide={hide} onClose={() => setElse(false)} onAdded={(f) => { setElse(false); setQ(''); done(f) }} />}
      {scan && <ScanSheet hide={hide} onClose={() => setScan(false)} onFood={(f) => { setScan(false); setOpen(f) }} />}
    </Screen>
  )
}
