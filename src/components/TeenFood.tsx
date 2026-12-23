import { useState } from 'react'
import type { Food } from '../data/foods'
import { hasAllergy, listed } from '../lib/allergens'
import { addEntry, addShopping, saveProduct } from '../lib/food'
import { isLiquid } from '../lib/foods'
import { labelAllergens, teenLook } from '../lib/teenscan'
import { toast } from '../lib/toast'
import type { Profile } from '../lib/types'
import { useStore } from '../store'
import { FoodAllergy } from './Allergy'
import { Sheet } from './food'
import { NumbersForm, OffCredit } from './FoodSheet'
import { Badge, Button, Card } from './ui'
import UseInShakes from './UseInShakes'

/** A scanned food for people under 18: allergens and plain words, never calories or a score. */
export default function TeenFood({ food: first, p, date, onClose }: { food: Food; p: Profile; date: string; onClose: () => void }) {
  const { food: state, setFood } = useStore()
  const [id, setId] = useState(first.id), [fixing, setFixing] = useState(false)
  const f = state.products.find((x) => x.id === id) ?? first, look = teenLook(f, p), has = labelAllergens(f)
  const done = (text: string) => { toast(text); onClose() }
  if (fixing) return <NumbersForm title="Fix the label" start={f} onClose={() => setFixing(false)} onSave={(x) => { setFood((y) => saveProduct(y, x)); setId(x.id); setFixing(false) }} />
  return (
    <Sheet title={f.name} onClose={onClose}>
      <Card tone="hero">
        {look.stop ? <><h2 className="font-bold">Not this one</h2><p className="mt-1 text-sm">{look.stop}</p></> : (
          <><h2 className="font-bold">{look.good.length ? 'Good for' : 'What it does for you'}</h2>
            {look.good.length > 0 && <div className="mt-2 flex flex-wrap gap-2">{look.good.map((x) => <Badge key={x} tone="accent">{x[0].toUpperCase() + x.slice(1)}</Badge>)}</div>}
            <p className="mt-2 text-sm">{look.text}</p></>
        )}
      </Card>
      <Card>
        <h2 className="font-bold">Allergens</h2>
        <p className="mt-1 text-sm">{has.length ? `The label names ${listed(has)}.` : 'None are listed here. That does not mean there are none.'} Always read the label.</p>
        {hasAllergy(p) && !look.stop && <div className="mt-2"><FoodAllergy food={f} scanned /></div>}
      </Card>
      {!look.stop && (
        <div className="grid gap-2">
          <Button block onClick={() => { setFood((x) => addEntry(x, date, { name: f.name, kind: 'food', kcal: 0, protein: 0 })); done(`${f.name} added to today.`) }}>I ate this</Button>
          <Button block variant="secondary" onClick={() => { setFood((x) => addShopping(x, [{ name: f.name, amount: f.grams, unit: isLiquid(f) ? 'ml' : 'g' }])); done('On your shopping list.') }}>Shopping list</Button>
        </div>
      )}
      {!look.stop && state.products.some((x) => x.id === f.id) && <UseInShakes key={f.id} food={f} p={p} hide />}
      <Card>
        <p className="text-sm"><span className="font-semibold">Is something wrong?</span> {f.off && !f.fixed ? 'Volunteers typed this product in, so it can have mistakes.' : 'You typed this one in.'}</p>
        <Button variant="secondary" size="sm" className="mt-3" icon="edit" onClick={() => setFixing(true)}>Fix the label</Button>
        {f.off && <OffCredit code={f.code} />}
      </Card>
    </Sheet>
  )
}
