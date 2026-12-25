import { useState } from 'react'
import { ALLERGENS, ALLERGEN_IDS, avoidText, hasAllergy, type AllergenId } from '../lib/allergens'
import { DIET_NAME, EATS, type Eats } from '../lib/diet'
import { MAX_FAMILY, ageNow, dropPerson, portionOf, portionText, savePerson, setAlone, usualPortion, type Person } from '../lib/family'
import { newId } from '../lib/food'
import { cleanName } from '../lib/name'
import { toast } from '../lib/toast'
import { ymd } from '../lib/week'
import { useStore } from '../store'
import { Button, Card, Chip, Field, IconButton, LinkButton, Screen, Why, inputCls } from '../components/ui'

const DAYS = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun']

/** The people at home: who they are, what they can not have, how much they eat and which dinners they share. */
export default function Family() {
  const { food, setFood } = useStore(), people = food.family?.people ?? [], today = ymd(new Date())
  const [edit, setEdit] = useState<Person | 'new' | undefined>(people.length ? undefined : 'new')
  const portion = (x: Person, n: number) => setFood((f) => savePerson(f, { ...x, n: n === usualPortion(ageNow(x, today)) ? undefined : n }))
  return (
    <Screen title="Family" subtitle="Dinners that everyone at home can have" action={<LinkButton to="/ahead" size="sm" icon="back">Meal plan</LinkButton>}>
      {people.length > 0 && (
        <ul className="space-y-3">
          {people.map((x) => {
            const age = ageNow(x, today), n = portionOf(x, today)
            return edit !== 'new' && edit?.id === x.id ? <li key={x.id}><PersonForm key={x.id} was={x} onDone={() => setEdit(undefined)} /></li> : (
              <li key={x.id}><Card>
                <div className="flex items-start justify-between gap-2"><div className="min-w-0"><h2 className="break-words text-lg font-bold">{x.name}</h2><p className="text-sm text-muted">{age === 0 ? 'Under 1 year' : age === 1 ? '1 year' : `${age} years`}{x.eats && x.eats !== 'all' && `, ${DIET_NAME[x.eats]}`}</p></div><Button size="sm" variant="secondary" aria-label={`Change ${x.name}`} onClick={() => setEdit(x)}>Change</Button></div>
                <p className="mt-2 break-words text-sm">{hasAllergy(x) ? `No ${avoidText(x).replace(/ and ([^,]*)$/, ' or $1')}.` : 'No allergies.'}</p>
                <div className="mt-2 flex items-center gap-2"><IconButton icon="minus" label={`Smaller portion for ${x.name}`} disabled={n <= 0} onClick={() => portion(x, n - 0.25)} /><span aria-live="polite" className="min-w-0 flex-1 text-center text-sm font-semibold">{n === 0 ? 'Does not eat along yet' : `Gets ${portionText(n)}`}</span><IconButton icon="plus" label={`Bigger portion for ${x.name}`} disabled={n >= 3} onClick={() => portion(x, n + 0.25)} /></div>
              </Card></li>
            )
          })}
        </ul>
      )}
      {edit === 'new' ? <PersonForm key={people.length} first={!people.length} onDone={() => setEdit(undefined)} /> : people.length < MAX_FAMILY && <Button block size="lg" onClick={() => setEdit('new')}>Add a person</Button>}
      {people.length > 0 && (
        <Card>
          <h2 className="text-lg font-bold leading-snug">Which dinners do you eat together?</h2>
          <div role="group" aria-label="Dinners together" className="mt-3 flex flex-wrap gap-2">{DAYS.map((d, k) => { const on = !food.family?.alone?.includes(k); return <Chip key={d} on={on} onClick={() => setFood((f) => setAlone(f, k, !on))}>{d}</Chip> })}</div>
          <p className="mt-3 text-sm text-muted">On the other days the meal plan is only for you.</p>
        </Card>
      )}
      {people.length > 0 && <LinkButton to="/ahead" block variant="primary">Go to my meal plan</LinkButton>}
      <Card tone="flat"><p className="text-sm text-muted">Names, ages and allergies stay on this phone. We never send them, and we never show calories or body numbers for your family. Always read the label when someone has an allergy.</p></Card>
      <Why label="How do you pick the portions?">Ages 1 to 3 start with a quarter of a grown-up serving, ages 4 and 5 with half, ages 6 to 12 with three quarters, and from 13 a whole one. That follows the American Academy of Pediatrics and the USDA meal pattern for child care. Every child is different, so change it with plus and minus.</Why>
    </Screen>
  )
}

function PersonForm({ was, first, onDone }: { was?: Person; first?: boolean; onDone: () => void }) {
  const setFood = useStore((s) => s.setFood), today = ymd(new Date())
  const [name, setName] = useState(was?.name ?? ''), [age, setAge] = useState(was ? String(ageNow(was, today)) : ''), [list, setList] = useState<AllergenId[]>(was?.allergies ?? []), [other, setOther] = useState(was?.allergyOther ?? ''), [eats, setEats] = useState<Eats>(was?.eats ?? 'all')
  const years = /^\d{1,3}$/.test(age) ? Number(age) : NaN, ok = !!cleanName(name) && years <= 120
  const save = () => {
    if (!ok) return
    const same = was && years === ageNow(was, today)
    const p: Person = { id: was?.id ?? newId(), name: cleanName(name), age: same ? was.age : years, at: same ? was.at : today, allergies: list, ...(other.trim() ? { allergyOther: other.trim() } : {}), ...(eats === 'all' ? {} : { eats }), ...(same && was.n !== undefined ? { n: was.n } : {}) }
    setFood((f) => savePerson(f, p))
    toast(was ? `${p.name} is changed.` : `${p.name} is added. Shared dinners fit ${p.name} from now on.`)
    onDone()
  }
  return (
    <Card>
      <form className="space-y-4" onSubmit={(e) => { e.preventDefault(); save() }}>
        <h2 className="text-lg font-bold leading-snug">{was ? `Change ${was.name}` : first ? 'Who do you cook for?' : 'Add a person'}</h2>
        <Field label="First name"><input className={inputCls} maxLength={30} autoComplete="off" value={name} onChange={(e) => setName(e.target.value)} /></Field>
        <Field label="Age in years" hint="Type 0 for a baby under 1."><input className={inputCls} inputMode="numeric" maxLength={3} value={age} onChange={(e) => setAge(e.target.value.replace(/\D/g, ''))} /></Field>
        <div><p className="font-semibold">Any food allergies?</p><p className="text-sm text-muted">Tap all that apply. Shared dinners leave these out.</p><div role="group" aria-label="Food allergies" className="mt-2 flex flex-wrap gap-2">{ALLERGEN_IDS.map((a) => <Chip key={a} on={list.includes(a)} onClick={() => setList(list.includes(a) ? list.filter((x) => x !== a) : [...list, a])}>{ALLERGENS[a].label}</Chip>)}</div></div>
        <Field label="Any other allergy" hint="Put a comma between them."><input className={inputCls} maxLength={200} value={other} onChange={(e) => setOther(e.target.value)} placeholder="Kiwi, coconut" /></Field>
        <div><p className="font-semibold">How do they eat?</p><div role="group" aria-label="How they eat" className="mt-2 flex flex-wrap gap-2">{EATS.map((x) => <Chip key={x.value} on={eats === x.value} onClick={() => setEats(x.value)}>{x.value === 'all' ? 'Everything' : x.label}</Chip>)}</div></div>
        <div className="grid gap-2"><Button type="submit" size="lg" block disabled={!ok}>Save</Button>{!first && <Button block variant="ghost" onClick={onDone}>Cancel</Button>}{was && <Button block variant="danger" onClick={() => { setFood((f) => dropPerson(f, was.id)); toast(`${was.name} is off the list.`); onDone() }}>Remove {was.name}</Button>}</div>
      </form>
    </Card>
  )
}
