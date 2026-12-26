import { useEffect, useRef, useState, type ReactNode } from 'react'
import { useNavigate } from 'react-router-dom'
import { INGREDIENTS } from '../data/shakes'
import { setMain } from '../lib/defaultshake'
import { drinkShake, lessPowder, mostMade, recentShakes, shakeBook, type BookShake } from '../lib/shakebook'
import { inOrder, totals } from '../lib/shakes'
import { toast } from '../lib/toast'
import type { Profile } from '../lib/types'
import { fmtAmount } from '../lib/units'
import { useStore } from '../store'
import Icon from './Icon'
import { Badge, Button, IconButton, Segmented } from './ui'

interface Ways { p: Profile; date: string; hide: boolean; /** they changed something: open it in the builder */ onChange: (id: string) => void; /** it is logged. The note says when less powder counted. */ onLogged: (note?: string) => void }
type Item = Pick<BookShake, 'id' | 'name' | 'amounts' | 'mine'> & { say?: string; best?: boolean }

/** The one question about a shake they have already (Dan, December 26, 2026): the same is logged at once, changed opens the ingredients. */
export function ShakeAsk({ x, p, date, onChange, onLogged }: Ways & { x: Item }) {
  const { food, setFood, units } = useStore(), main = food.main === x.id
  return (
    <div>
      <p className="text-sm text-muted">{Object.entries(inOrder(x.amounts)).map(([id, n]) => `${INGREDIENTS[id].name} ${fmtAmount(n, INGREDIENTS[id].unit, id === 'creatine' ? 'metric' : units)}`).join(', ')}</p>
      <p className="mt-3 font-semibold">Did you change it, or is it the same?</p>
      <div className="mt-2 grid gap-2">
        <Button block icon="check" onClick={() => { const note = lessPowder(food, p, date, x.amounts); setFood((f) => drinkShake(f, p, date, x)); onLogged(note) }}>Same, I drank this</Button>
        <Button block variant="secondary" icon="edit" onClick={() => onChange(x.id)}>I changed it</Button>
      </div>
      <div className="mt-1 flex flex-wrap justify-between gap-x-2">
        <Button size="sm" variant="ghost" onClick={() => { setFood((f) => setMain(f, main ? undefined : x.id)); toast(main ? 'No default shake now.' : `${x.name} is your default shake.`) }}>{main ? 'Take off as default' : 'Make it my default'}</Button>
        {x.mine && <Button size="sm" variant="ghost" aria-label={`Delete ${x.name}`} onClick={() => { setFood((f) => ({ ...f, favs: f.favs.filter((y) => y.id !== x.id) })); toast(`${x.name} is deleted.`) }}>Delete</Button>}
      </div>
    </div>
  )
}

/** Shakes as a list. A tap on one opens the question right under it. */
export function ShakeRows({ items, label, ...ways }: Ways & { items: Item[]; label: string }) {
  const [open, setOpen] = useState<string>(), main = useStore((s) => s.food.main)
  return (
    <ul aria-label={label} className="divide-y divide-line">{items.map((x) => { const t = totals(x.amounts), on = open === x.id; return (
      <li key={x.id}>
        <button aria-expanded={on} className="flex min-h-14 w-full items-center gap-2 py-2 text-left" onClick={() => setOpen(on ? undefined : x.id)}>
          <span className="min-w-0 flex-1 break-words"><span className="block font-semibold">{x.name}</span>{(x.say || !ways.hide) && <span className="block text-sm text-muted">{[x.say, ways.hide ? '' : `${Math.round(t.kcal).toLocaleString()} kcal, ${Math.round(t.protein)} g protein`].filter(Boolean).join('. ')}</span>}</span>
          {x.id === main ? <Badge tone="accent">Your default</Badge> : x.best && <Badge tone="accent">Best for you</Badge>}
          <Icon name="chevron" size={18} className={on ? 'rotate-90 text-muted' : 'text-muted'} />
        </button>
        {on && <div className="rise pb-3"><ShakeAsk x={x} {...ways} onChange={(id) => { setOpen(undefined); ways.onChange(id) }} onLogged={(n) => { setOpen(undefined); ways.onLogged(n) }} /></div>}
      </li>
    ) })}</ul>
  )
}

type Folder = 'most' | 'recent' | 'all'
const FOLDERS: { v: Folder; label: string }[] = [{ v: 'most', label: 'Most made' }, { v: 'recent', label: 'Recent' }, { v: 'all', label: 'All shakes' }]
const EMPTY: Record<Folder, string> = { most: 'Shakes you had twice or more show here.', recent: 'The shakes you drink show here, the last one first.', all: 'Every shake you make in the shake builder is kept here.' }

/** The button, and the panel that slides in from the side with their shakes in three folders. */
export default function MyShakes({ p, date, hide, onChange, onLogged }: Omit<Ways, 'onChange' | 'onLogged'> & Partial<Pick<Ways, 'onChange' | 'onLogged'>>) {
  const [open, setOpen] = useState(false), nav = useNavigate()
  return (
    <>
      <Button block variant="secondary" icon="list" aria-haspopup="dialog" onClick={() => setOpen(true)}>My shakes</Button>
      {open && <Side title="My shakes" onClose={() => setOpen(false)}><Folders p={p} date={date} hide={hide}
        onChange={(id) => { setOpen(false); if (onChange) onChange(id); else nav(`/shake?change=${id}`) }}
        onLogged={(note) => { setOpen(false); if (onLogged) onLogged(note); else toast(note ?? 'Your shake is logged.') }} /></Side>}
    </>
  )
}

function Folders(ways: Ways) {
  const food = useStore((s) => s.food), book = shakeBook(food, ways.p)
  const lists: Record<Folder, BookShake[]> = { most: mostMade(book), recent: recentShakes(book), all: book }
  const [tab, setTab] = useState<Folder>(() => (lists.most.length ? 'most' : lists.recent.length ? 'recent' : 'all'))
  const items = lists[tab].map((x) => (tab === 'most' ? { ...x, say: `${x.times} times` } : x))
  return (
    <>
      <Segmented label="Which shakes" value={tab} options={FOLDERS} onChange={setTab} />
      {items.length ? <ShakeRows key={tab} label={FOLDERS.find((x) => x.v === tab)!.label} items={items} {...ways} /> : <p className="text-sm text-muted">{EMPTY[tab]}</p>}
    </>
  )
}

/** A panel from the right side. Escape, the cross and a tap next to it close it. */
function Side({ title, onClose, children }: { title: string; onClose: () => void; children: ReactNode }) {
  const ref = useRef<HTMLHeadingElement>(null), close = useRef(onClose)
  useEffect(() => { close.current = onClose })
  useEffect(() => {
    const before = document.activeElement as HTMLElement | null, old = document.body.style.overflow
    ref.current?.focus({ preventScroll: true }); document.body.style.overflow = 'hidden'
    const key = (e: KeyboardEvent) => { if (e.key === 'Escape') close.current() }
    window.addEventListener('keydown', key)
    return () => { window.removeEventListener('keydown', key); document.body.style.overflow = old; before?.focus?.({ preventScroll: true }) }
  }, [])
  return (
    <div role="dialog" aria-modal="true" aria-label={title} className="fixed inset-0 z-[110] flex justify-end">
      <div aria-hidden className="absolute inset-0 bg-bg/70" onClick={onClose} />
      <div className="side-in relative h-full w-[min(24rem,92vw)] overflow-y-auto overscroll-contain border-l border-line bg-surface px-4 pb-[calc(2rem+env(safe-area-inset-bottom))] pr-[max(1rem,env(safe-area-inset-right))] pt-[max(1rem,env(safe-area-inset-top))] text-text shadow-2xl">
        <header className="mb-3 flex items-center gap-3"><h2 ref={ref} tabIndex={-1} className="min-w-0 flex-1 text-xl font-extrabold outline-none">{title}</h2><IconButton icon="x" label="Close" onClick={onClose} /></header>
        <div className="space-y-3">{children}</div>
      </div>
    </div>
  )
}
