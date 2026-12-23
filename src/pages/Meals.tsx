import { toast } from '../lib/toast'
import { useMemo, useState } from 'react'
import { Navigate, useNavigate, useSearchParams } from 'react-router-dom'
import { DishCard, DishGrid, DishSheet, useLibrary } from '../components/Dish'
import { Button, Card, Chip, Field, IconButton, LinkButton, Screen, inputCls } from '../components/ui'
import { newId, toggleHidden, toggleLike } from '../lib/food'
import { EFFORT, SIZE, ideaHelp, pickMeals, type Effort, type Filter, type Size } from '../lib/library'
import { warnAbout } from '../lib/ownfood'
import { isMinor } from '../lib/shakes'
import type { Profile } from '../lib/types'
import { ymd } from '../lib/week'
import { isComplete, useStore } from '../store'

export default function Meals() {
  const profile = useStore((s) => s.profile)
  return isComplete(profile) ? <All p={profile} /> : <Navigate to="/quiz" replace />
}
const PAGE = 12
function All({ p }: { p: Profile }) {
  const { food, setFood } = useStore()
  const lib = useLibrary(), nav = useNavigate()
  const [params] = useSearchParams()
  const [f, setF] = useState<Filter>(() => (params.get('size') === 'snack' ? { size: 'snack' } : {}))
  const [n, setN] = useState(PAGE)
  const [gone, setGone] = useState<{ id: string; name: string; liked: boolean }>()
  const hide = isMinor(p) || !!food.hideNumbers
  const { likes, hidden, ideas } = food
  const [first] = useState(likes) // a new star moves a meal up next time, not under their thumb
  const list = useMemo(() => (lib ? pickMeals(lib.meals, p, { likes: f.liked ? likes : first, hidden, ideas }, f) : []), [lib, p, likes, first, hidden, ideas, f])
  const open = lib?.meals.find((m) => m.id === params.get('r'))
  const put = (x: Filter) => { setF((y) => ({ ...y, ...x })); setN(PAGE) }
  const close = () => (window.history.state?.idx > 0 ? nav(-1) : nav('/meals', { replace: true }))
  const row = 'flex flex-wrap gap-2'
  return (
    <Screen title="Meals" subtitle="Tap a picture for the whole recipe" action={<LinkButton to="/eat" size="sm" icon="back">Eat</LinkButton>}>
      <input type="search" aria-label="Search meals" placeholder="Search, for example chicken or Mexican" className={inputCls} value={f.q ?? ''} onChange={(e) => put({ q: e.target.value })} />
      <div className="space-y-3">
        <div className={row} role="group" aria-label="How hard to make">{(Object.keys(EFFORT) as Effort[]).map((k) => <Chip key={k} on={f.effort === k} onClick={() => put({ effort: f.effort === k ? undefined : k })}>{EFFORT[k].label}</Chip>)}</div>
        <p className="text-sm text-muted">{f.effort ? `${EFFORT[f.effort].label}: ${EFFORT[f.effort].hint}.` : 'Easy is 15 minutes or less, medium up to 35, and hard takes longer.'}</p>
        <div className={row} role="group" aria-label="How big">{(Object.keys(SIZE) as Size[]).map((k) => <Chip key={k} on={f.size === k} onClick={() => put({ size: f.size === k ? undefined : k })}>{SIZE[k]}</Chip>)}<Chip on={!!f.liked} onClick={() => put({ liked: !f.liked })}>Favorites</Chip></div>
      </div>
      <p role="status" className="text-sm font-semibold">{lib ? `${list.length} ${list.length === 1 ? 'meal' : 'meals'}` : 'Loading meals.'}</p>
      {gone && <div className="flex flex-wrap items-center justify-between gap-2 rounded-2xl bg-surface2 px-3 text-sm"><p className="min-w-0 flex-1 py-2">You will not see {gone.name} again.</p><Button size="sm" variant="ghost" onClick={() => { setFood((x) => (gone.liked ? toggleLike(x, gone.id) : toggleHidden(x, gone.id))); setGone(undefined) }}>Undo</Button></div>}
      <DishGrid label="Meals">{list.slice(0, n).map((m) => <DishCard key={m.id} d={m} hide={hide} onOpen={() => nav(`/meals?r=${m.id}`)} onHide={() => setGone({ id: m.id, name: m.name, liked: likes.includes(m.id) })} />)}</DishGrid>
      {list.length > n && <Button block variant="secondary" onClick={() => setN(n + PAGE)}>Show more</Button>}
      {lib && !list.length && <Card><p className="text-sm">{f.liked && !likes.length ? 'Tap the star on a meal to keep it here.' : 'Nothing fits all of that. Try one thing less.'}</p></Card>}
      <Other p={p} onLook={(q) => { setF({ q }); setN(PAGE); window.scrollTo({ top: 0 }) }} />
      {hidden.length > 0 && <Button variant="ghost" size="sm" onClick={() => setFood((x) => ({ ...x, hidden: [] }))}>Show the {hidden.length} hidden again</Button>}
      {open && <DishSheet key={open.id} d={open} p={p} date={ymd(new Date())} hide={hide} onClose={close} />}
    </Screen>
  )
}

/** "Other": what they made or the theme they like. It stays on the phone and changes which meals come first. */
function Other({ p, onLook }: { p: Profile; onLook: (q: string) => void }) {
  const { food, setFood } = useStore()
  const [text, setText] = useState('')
  const [said, setSaid] = useState<{ text: string; help: string }>()
  const save = () => {
    const t = text.replace(/\s+/g, ' ').trim().slice(0, 200), warn = warnAbout(t, p)
    if (t.length < 3) return
    if (warn) return setSaid({ text: '', help: warn })
    setFood((f) => ({ ...f, ideas: [{ id: newId(), text: t, at: Date.now() }, ...f.ideas.filter((x) => x.text !== t)].slice(0, 50) }))
    setSaid({ text: t, help: ideaHelp(t) }); setText('')
    toast(`Saved. Here are meals like ${t.slice(0, 40)}.`); onLook(t)
  }
  return (
    <Card>
      <h2 className="font-bold">Other: made something else?</h2>
      <form className="mt-2 space-y-3" onSubmit={(e) => { e.preventDefault(); save() }}>
        <Field label="Type what you added, or the theme you made" hint="It stays on this phone, and we show meals like it first."><input className={inputCls} value={text} maxLength={200} placeholder="For example taco night, or eggs with salsa" onChange={(e) => setText(e.target.value)} /></Field>
        <Button type="submit" block disabled={text.trim().length < 3}>Save</Button>
      </form>
      {said && <div role="status" className="mt-3 rounded-2xl bg-surface2 p-3 text-sm"><p>{said.help}</p>{said.text && <Button size="sm" variant="ghost" onClick={() => onLook(said.text)}>Show meals like it</Button>}</div>}
      {food.ideas.length > 0 && <ul className="mt-3 divide-y divide-line text-sm">{food.ideas.slice(0, 6).map((x) => <li key={x.id} className="flex items-center gap-2"><button className="min-h-11 min-w-0 flex-1 break-words text-left" onClick={() => onLook(x.text)}>{x.text}</button><IconButton icon="x" label={`Delete ${x.text}`} onClick={() => setFood((f) => ({ ...f, ideas: f.ideas.filter((y) => y.id !== x.id) }))} /></li>)}</ul>}
    </Card>
  )
}
