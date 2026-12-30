import { useEffect, useRef, useState } from 'react'
import type { AddKind } from '../data/addons'
import type { Food } from '../data/foods'
import { finder } from '../lib/again'
import { addOf, askAbout, changeAdd, chipsFor, kindFor, lastAdds, madeIt, nothingElse, putOn, shortName, withText } from '../lib/addons'
import { dayOf, hadPowder, scoopsAt, type FoodEntry } from '../lib/food'
import { allWays } from '../lib/howmuch'
import { capText, powderCap } from '../lib/shakes'
import { teenLook } from '../lib/teenscan'
import type { Profile } from '../lib/types'
import { ymd } from '../lib/week'
import { isComplete, useStore } from '../store'
import { FoodAllergy } from './Allergy'
import HowMuch from './HowMuch'
import Icon from './Icon'
import PickFood from './PickFood'
import { ScanSheet } from './ScanFood'
import { Sheet } from './food'
import { Button, Card, Chip } from './ui'

/** The taps for one kind of food, and a scan or a search for everything else. */
export function AddPicker({ kind, p, hide, have, times = 1, left, onAdd }: { kind: AddKind; p: Profile; hide: boolean; /** names that are on it already */ have: readonly string[]; /** 3 tacos get cheese 3 times */ times?: number; /** scoops of powder they still have today */ left?: number; onAdd: (f: Food, grams: number) => void }) {
  const usual = useStore((s) => s.food.usual), minor = p.age < 18
  const [scan, setScan] = useState(false), [find, setFind] = useState(false), [no, setNo] = useState<string>()
  const add = (f: Food) => {
    const stop = minor ? teenLook(f, p).stop : undefined
    setScan(false); setFind(false); setNo(stop ? `${f.name}: ${stop}` : undefined)
    if (!stop) onAdd(f, usual[f.id] ?? f.grams)
  }
  return (
    <>
      <div role="group" aria-label={kind.ask} className="flex flex-wrap gap-2">{chipsFor(kind, p, have, left === undefined ? undefined : left / times).map(({ food, grams }) => <Chip key={food.id} on={false} type="button" onClick={() => { setNo(undefined); onAdd(food, Math.round(grams * times)) }}>{shortName(food)}</Chip>)}</div>
      <div className="mt-3 grid grid-cols-[repeat(auto-fit,minmax(min(100%,8rem),1fr))] gap-2"><Button size="sm" type="button" variant="secondary" icon="barcode" onClick={() => setScan(true)}>Scan one</Button><Button size="sm" type="button" variant="secondary" icon="plus" onClick={() => setFind(true)}>Something else</Button></div>
      {no && <p role="status" className="mt-2 text-sm font-semibold">{no}</p>}
      {scan && <ScanSheet title="Scan what was on it" hide={hide} onClose={() => setScan(false)} onFood={add} />}
      {find && <PickFood first="" p={p} hide={hide} onClose={() => setFind(false)} onPick={add} />}
    </>
  )
}

/** What was on a food that is on the day already. */
export function AddOnSheet({ x, date, p, hide, asked, onClose }: { x: FoodEntry; date: string; p: Profile; hide: boolean; /** it opened by itself after they logged it */ asked?: boolean; onClose: () => void }) {
  const { food, setFood, units } = useStore(), [much, setMuch] = useState<number>()
  const had = hadPowder(food, date), over = had > powderCap(p) && scoopsAt(x) > 0
  const name = x.piece?.of ?? x.name, kind = kindFor(name), adds = x.adds ?? [], find = finder(food), last = lastAdds(food, x).filter((a) => !a.food || find(a.food))
  // the numbers of today, also when they fixed a label since then
  const again = () => setFood((f) => putOn(f, date, x.id, last.map((a) => { const y = a.food ? find(a.food) : undefined; return y ? addOf(y, a.grams ?? y.grams, p) : a })))
  const close = () => { if (asked && !adds.length) setFood((f) => nothingElse(f, x)); onClose() }
  return (
    <Sheet title={name} onClose={close}>
      <Card help="add-ons">
        <h2 className="text-lg font-bold leading-snug">{kind.ask}</h2>
        <p className="mb-3 mt-1 text-sm text-muted">Tap everything it had. You can scan each one too, and change how much below.</p>
        {!adds.length && last.length > 0 && <Button block variant="secondary" className="mb-3 h-auto! py-3" onClick={again}>Same as last time: {withText(last).replace('With ', '')}</Button>}
        <AddPicker kind={kind} p={p} hide={hide} have={adds.map((a) => a.name)} left={powderCap(p) - had} onAdd={(f, g) => setFood((s) => putOn(s, date, x.id, [addOf(f, g, p)]))} />
      </Card>
      {adds.length > 0 && (
        <Card className="py-2!">
          <ul aria-label="On it" className="divide-y divide-line">{adds.map((a, k) => {
            const f = a.food ? find(a.food) : undefined
            return (
              <li key={`${k}${a.name}`} className="py-2">
                <div className="flex items-start gap-2">
                  <p className="min-w-0 flex-1 break-words font-semibold">{a.name}{f && <FoodAllergy food={f} scanned />}{!hide && <span className="block text-sm font-normal text-muted">{f?.noKcal ? 'Not counted, we do not know the calories' : `${a.kcal.toLocaleString()} kcal, ${a.protein} g protein`}</span>}</p>
                  <button aria-label={`Take off ${a.name}`} className="flex size-11 shrink-0 items-center justify-center text-muted" onClick={() => { setMuch(undefined); setFood((s) => changeAdd(s, date, x.id, k)) }}><Icon name="x" size={18} /></button>
                </div>
                {f && a.grams && (much === k
                  ? <div className="mt-1 rounded-2xl bg-surface2 p-3"><HowMuch food={f} grams={a.grams} label="How much was on it?" onGrams={(g) => setFood((s) => changeAdd(s, date, x.id, k, addOf(f, g, p)))} /><Button size="sm" block className="mt-3" onClick={() => setMuch(undefined)}>Done</Button></div>
                  : <button className="min-h-11 w-full text-left text-sm" onClick={() => setMuch(k)} aria-label={`How much ${a.name}`}><span className="font-semibold">{allWays(f, a.grams).slice(0, 2).join(' · ') || units}</span> <span className="font-semibold text-accent">Change</span></button>)}
              </li>
            )
          })}</ul>
          {kind.mix && !hide && <MadeIt on={!!x.own} onChange={(on) => setFood((s) => madeIt(s, date, x.id, on))} />}
        </Card>
      )}
      {over && <p role="status" className="text-sm font-semibold">This is more protein powder than your limit for today. {capText(p)}</p>}
      {!hide && adds.length > 0 && <p role="status" className="text-center text-lg font-extrabold tabular-nums">{x.kcal.toLocaleString()} kcal, {x.protein} g protein together</p>}
      <Button size="lg" block onClick={close}>{adds.length ? 'Done' : asked ? 'Nothing else' : 'Close'}</Button>
    </Sheet>
  )
}
/** A trail mix of their own is what they put in it, not the one from our list as well. */
export const MadeIt = ({ on, onChange }: { on: boolean; onChange: (on: boolean) => void }) => (
  <label className="flex min-h-14 items-center justify-between gap-3 border-t border-line text-sm font-semibold"><span>I made it myself. Count only what I add here.</span><input type="checkbox" className="size-6 shrink-0 accent-[var(--color-accent)]" checked={on} onChange={(e) => onChange(e.target.checked)} /></label>
)

/** Asks once, right after someone logs a food that says too little, wherever they logged it. */
export default function AddOnAsk() {
  const p = useStore((s) => s.profile)
  return isComplete(p) ? <Ask p={p} /> : null
}
function Ask({ p }: { p: Profile }) {
  const food = useStore((s) => s.food), date = ymd(new Date()), log = dayOf(food, date).log
  const seen = useRef<Set<string>>(undefined), [id, setId] = useState<string>()
  useEffect(() => {
    if (!seen.current) { seen.current = new Set(log.map((x) => x.id)); return }
    const fresh = log.filter((x) => !seen.current!.has(x.id))
    for (const x of fresh) seen.current.add(x.id)
    const x = fresh.find((y) => Math.abs(Date.now() - y.at) < 10_000 && askAbout(food, y))
    // several at once is a day that came back, or "yesterday again": nobody wants to answer for each
    if (x && fresh.length === 1) setId(x.id)
  }, [log, food])
  const x = log.find((y) => y.id === id)
  return x ? <AddOnSheet key={x.id} x={x} date={date} p={p} hide={p.age < 18 || !!food.hideNumbers} asked onClose={() => setId(undefined)} /> : null
}
