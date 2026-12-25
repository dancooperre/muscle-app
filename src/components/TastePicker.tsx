import { useMemo, useState } from 'react'
import { TASTES } from '../data/tastes'
import { menuPool } from '../lib/menu'
import type { Profile } from '../lib/types'
import { useStore } from '../store'
import { useLibrary } from './Dish'
import { BottomBar, Button, Chip } from './ui'

/** Tick the foods they like, group by group, on one screen. It says how many meals that gives. */
export default function TastePicker({ value, onChange }: { value: string[]; onChange: (v: string[]) => void }) {
  const lib = useLibrary(), profile = useStore((s) => s.profile), hidden = useStore((s) => s.food.hidden)
  const fit = useMemo(() => (lib ? menuPool(lib.meals, { age: 18, ...profile, tastes: 'some', foodsLiked: value } as Profile, hidden).length : undefined), [lib, profile, hidden, value])
  const flip = (id: string) => onChange(value.includes(id) ? value.filter((x) => x !== id) : [...value, id])
  return (
    <div className="space-y-6">
      {TASTES.map((g) => {
        const ids = g.items.map((x) => x.id), all = ids.every((x) => value.includes(x))
        return (
          <div key={g.id} role="group" aria-label={g.label}>
            <div className="flex items-center justify-between gap-2"><p className="font-semibold">{g.label}</p><Button size="sm" variant="ghost" aria-label={`${all ? 'None of these' : 'Select all'}: ${g.label}`} onClick={() => onChange(all ? value.filter((x) => !ids.includes(x)) : [...new Set([...value, ...ids])])}>{all ? 'None of these' : 'Select all'}</Button></div>
            <div className="mt-1 flex flex-wrap gap-2">{g.items.map((x) => <Chip key={x.id} on={value.includes(x.id)} onClick={() => flip(x.id)}>{value.includes(x.id) ? '✓ ' : ''}{x.label}</Chip>)}</div>
          </div>
        )
      })}
      {fit !== undefined && value.length > 0 && <p role="status" className="text-sm font-semibold">{fit === 0 ? 'No meals fit yet. Tick a few more.' : `${fit} ${fit === 1 ? 'meal fits' : 'meals fit'}.${fit < 15 ? ' Tick a few more, or you will see the same ones a lot.' : ''}`}</p>}
    </div>
  )
}
export function TasteStep({ label, onDone }: { label: string; onDone: () => void }) {
  const { profile, setAnswer } = useStore()
  const [list, setList] = useState(profile.foodsLiked ?? [])
  return <div><TastePicker value={list} onChange={setList} /><BottomBar><Button size="lg" block disabled={!list.length} onClick={() => { setAnswer('foodsLiked', list); onDone() }}>{label}</Button></BottomBar></div>
}
