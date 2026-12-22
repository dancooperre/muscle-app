import { useState } from 'react'
import { GEAR_GROUPS, RUNNING_WEIGHTS_MIN_AGE, type GearGroup, type GearId } from '../data/gear'
import { gearOf, startGear, type TrainAt } from '../lib/equipment'
import { readWeight, showWeight, weightUnit } from '../lib/units'
import { useStore } from '../store'
import { BottomBar, Button, Chip, Segmented, inputCls } from './ui'

const AT: { v: TrainAt; label: string }[] = [{ v: 'gym', label: 'Full gym' }, { v: 'home', label: 'Home' }, { v: 'both', label: 'Both' }]

/** Asks about every piece of equipment, group by group. Nothing is planned with something left unticked. */
export default function GearPicker({ label, onDone }: { label: string; onDone: () => void }) {
  const { profile, units, setGear } = useStore()
  const [at, setAt] = useState<TrainAt | undefined>(profile.trainAt)
  const [gear, setList] = useState<GearId[]>(() => gearOf(profile))
  const showLb = (kg?: number) => (kg ? String(showWeight(kg, units)) : '')
  const [vest, setVest] = useState(showLb(profile.vestKg))
  const [ankle, setAnkle] = useState(showLb(profile.ankleKg))
  const kg = (t: string) => { const n = parseFloat(t.replace(',', '.')); return Number.isFinite(n) && n > 0 ? Math.round(readWeight(n, units) * 100) / 100 : undefined }

  const pickAt = (v: TrainAt) => { setAt(v); setList(startGear(v, gearOf(profile))) }
  const toggle = (id: GearId) => setList((l) => (l.includes(id) ? l.filter((x) => x !== id) : [...l, id]))
  const groupIds = (g: GearGroup) => g.items.map((i) => i.id)
  const groups = GEAR_GROUPS.filter((g) => g.id !== 'running' || (profile.age ?? 18) >= RUNNING_WEIGHTS_MIN_AGE)

  return (
    <div className="space-y-6">
      <div>
        <p className="font-semibold">Where do you train?</p>
        <div className="mt-2"><Segmented label="Where do you train?" value={at} onChange={pickAt} options={AT} /></div>
        {at && at !== 'home' && <p className="mt-2 text-sm text-muted">We ticked everything a full gym has. Untick what yours is missing.</p>}
        {at === 'home' && <p className="mt-2 text-sm text-muted">Tick only what you have. We never plan anything you leave out.</p>}
      </div>
      {at && groups.map((g) => {
        const ids = groupIds(g)
        const none = !ids.some((i) => gear.includes(i)), all = ids.every((i) => gear.includes(i))
        return (
          <div key={g.id} role="group" aria-label={g.label}>
            <p className="font-semibold">{g.label}</p>
            {g.hint && <p className="mt-0.5 text-sm text-muted">{g.hint}</p>}
            <div className="mt-2 flex flex-wrap gap-2">
              {g.items.map((i) => <Chip key={i.id} on={gear.includes(i.id)} onClick={() => toggle(i.id)}>{gear.includes(i.id) ? '✓ ' : ''}{i.label}</Chip>)}
            </div>
            <div className="mt-2 flex gap-2">
              <Button size="sm" variant="ghost" disabled={all} aria-label={`Select all: ${g.label}`} onClick={() => setList((l) => [...new Set([...l, ...ids])])}>Select all</Button>
              <Chip on={none} aria-label={`None of these: ${g.label}`} onClick={() => setList((l) => l.filter((x) => !ids.includes(x)))}>None of these</Chip>
            </div>
            {g.id === 'running' && (['vest', 'ankle-weights'] as const).filter((x) => gear.includes(x)).map((x) => (
              <label key={x} className="mt-3 flex items-center gap-3 text-sm">
                <span className="flex-1">{x === 'vest' ? 'How heavy is the vest?' : 'How heavy is each ankle weight?'}</span>
                <input inputMode="decimal" value={x === 'vest' ? vest : ankle} onChange={(e) => (x === 'vest' ? setVest : setAnkle)(e.target.value)} className={`${inputCls} w-24!`} aria-label={x === 'vest' ? 'Vest weight' : 'Ankle weight'} />
                <span className="text-muted">{weightUnit(units)}</span>
              </label>
            ))}
          </div>
        )
      })}
      <BottomBar>
        <Button size="lg" block disabled={!at} onClick={() => { setGear({ gear, trainAt: at!, vestKg: gear.includes('vest') ? kg(vest) : undefined, ankleKg: gear.includes('ankle-weights') ? kg(ankle) : undefined }); onDone() }}>{label}</Button>
      </BottomBar>
    </div>
  )
}
