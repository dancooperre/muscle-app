import { useEffect, useState } from 'react'
import type { Food } from '../data/foods'

type Guide = typeof import('../data/foodguide')['GUIDE']
let kept: Guide | undefined
/** What a food is, what it tastes like and what it is good for (Dan, January 2, 2027). The words load when they are first needed. */
export default function FoodGuide({ food }: { food: Food }) {
  const [guide, setGuide] = useState(kept)
  useEffect(() => { if (!kept) import('../data/foodguide').then((m) => { kept = m.GUIDE; setGuide(m.GUIDE) }, () => undefined) }, [])
  const g = guide?.[food.as ?? food.name]
  if (!g) return null
  return (
    <dl className="space-y-1 text-sm">
      {(['What it is', 'Tastes', 'Good for'] as const).map((t, i) => <div key={t}><dt className="inline font-semibold">{t}: </dt><dd className="inline">{g[i]}.</dd></div>)}
    </dl>
  )
}
