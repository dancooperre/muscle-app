import { useState } from 'react'
import type { Food } from '../data/foods'
import { asShake, drinkMade, isTub, madeBefore, madeStop, overCap } from '../lib/madeshake'
import { toast } from '../lib/toast'
import type { Profile } from '../lib/types'
import { useStore } from '../store'
import { FoodAllergy } from './Allergy'
import { Plus } from './EatAgain'
import { amountOf, kcalLine, Sheet } from './food'
import { NumbersForm, OffCredit } from './FoodSheet'
import HowMuch from './HowMuch'
import ScanFood from './ScanFood'
import { Button, Card, LinkButton } from './ui'
import { saveProduct } from '../lib/food'

interface Props { p: Profile; date: string; hide: boolean; onLogged?: () => void }

/** A shake from the store, of any brand (Dan, December 25, 2026): scan it, and it is today's shake. */
export default function MadeShake(x: Props) {
  const [open, setOpen] = useState(false)
  return (
    <>
      <Button block variant="secondary" icon="barcode" onClick={() => setOpen(true)}>Log already made shake</Button>
      {open && <MadeSheet {...x} onClose={() => setOpen(false)} />}
    </>
  )
}

function MadeSheet({ p, date, hide, onLogged, onClose }: Props & { onClose: () => void }) {
  const { food, setFood, units } = useStore()
  const [got, setGot] = useState<Food>(), [grams, setGrams] = useState(0), [fixing, setFixing] = useState(false)
  const before = madeBefore(food, p), [camera] = useState(before.length === 0)
  const pick = (f: Food) => { const s = asShake(f); setGot(s); setGrams(food.usual[s.id] ?? s.grams) }
  const log = (f: Food, g: number) => {
    const over = overCap(food, date, f, g, p)
    setFood((s) => drinkMade(s, date, f, g, p))
    toast(over ? `${f.name.slice(0, 40)} is logged. ${over}` : `${f.name.slice(0, 40)} is logged as your shake.`)
    onLogged?.(); onClose()
  }
  if (got && fixing) return <NumbersForm title="Fix the numbers" start={got} onClose={() => setFixing(false)} onSave={(f) => { setFood((s) => saveProduct(s, f)); pick(f); setGrams(f.grams); setFixing(false) }} />
  if (got) {
    const tub = isTub(got), stop = tub ? undefined : madeStop(got, grams, p), over = tub || stop ? undefined : overCap(food, date, got, grams, p)
    return (
      <Sheet title={got.name} onClose={() => setGot(undefined)}>
        {tub ? (
          <Card tone="hero"><h2 className="font-bold">This one is a powder</h2><p className="mt-1 text-sm">Put it in the shake builder with your milk, so everything in your glass counts.</p><LinkButton to="/shake" variant="primary" block className="mt-3" onClick={onClose}>Open the shake builder</LinkButton></Card>
        ) : stop ? (
          <Card tone="hero"><h2 className="font-bold">Not this one</h2><p className="mt-1 text-sm">{stop}</p></Card>
        ) : (
          <>
            <FoodAllergy food={got} scanned />
            <Card>
              <HowMuch key={got.id} food={got} grams={grams} onGrams={setGrams} />
              {!hide && <p className="mt-3 text-sm font-semibold" aria-live="polite">{kcalLine(got, grams)}</p>}
            </Card>
            {over && <p role="status" className="text-sm font-semibold">{over}</p>}
            <Button block icon="check" disabled={!(grams > 0)} onClick={() => log(got, grams)}>I drank this</Button>
          </>
        )}
        <Button block variant="ghost" onClick={() => setGot(undefined)}>Scan another one</Button>
        <Card>
          <p className="text-sm"><span className="font-semibold">Check the label.</span> {got.off && !got.fixed ? 'Volunteers typed this product in, so it can have mistakes.' : 'You added this one from the label.'}</p>
          <Button variant="secondary" size="sm" className="mt-3" icon="edit" onClick={() => setFixing(true)}>{hide ? 'Fix the label' : 'Fix the numbers'}</Button>
          {got.off && <OffCredit code={got.code} />}
        </Card>
      </Sheet>
    )
  }
  return (
    <Sheet title="Log already made shake" onClose={onClose}>
      <p className="text-sm">For a shake you bought ready to drink. Any brand works. Scan the bottle, and it counts as your shake today.</p>
      {before.length > 0 && (
        <Card className="py-2!">
          <h2 className="pt-2 font-bold">You had these before</h2>
          <ul className="divide-y divide-line">{before.map((f) => { const g = food.usual[f.id] ?? f.grams; return (
            <li key={f.id} className="flex items-center gap-2 py-1.5">
              <button className="min-h-14 min-w-0 flex-1 break-words text-left" onClick={() => pick(f)}><span className="block font-semibold">{f.name}</span><span className="block text-sm text-muted">{amountOf(f, g, units)}{!hide && `, ${kcalLine(f, g)}`}</span><FoodAllergy food={f} /></button>
              <Plus label={`Log ${f.name} again`} onClick={() => log(f, g)} />
            </li>
          ) })}</ul>
        </Card>
      )}
      <ScanFood hide={hide} cat="drink" camera={camera} onFood={pick} />
    </Sheet>
  )
}
