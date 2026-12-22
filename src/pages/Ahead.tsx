import { Navigate } from 'react-router-dom'
import Icon from '../components/Icon'
import { Card, LinkButton, Screen, SectionTitle } from '../components/ui'
import { unplan } from '../lib/food'
import type { Profile } from '../lib/types'
import { useEat } from '../lib/useEat'
import { addDays, parseYmd, ymd } from '../lib/week'
import { isComplete, useStore } from '../store'

export default function Ahead() {
  const profile = useStore((s) => s.profile)
  return isComplete(profile) ? (profile.age < 18 ? <Navigate to="/eat" replace /> : <Week p={profile} />) : <Navigate to="/quiz" replace />
}
const DAY = new Intl.DateTimeFormat('en-US', { weekday: 'long', month: 'short', day: 'numeric' })
function Week({ p }: { p: Profile }) {
  const { food, setFood } = useStore()
  const { date, hide } = useEat(p)
  return (
    <Screen title="Plan ahead" subtitle="Put food on a day, then tap it that day to log it. It goes on your shopping list too." action={<LinkButton to="/eat" size="sm" icon="back">Eat</LinkButton>}>
      {Array.from({ length: 7 }, (_, k) => ymd(addDays(parseYmd(date), k + 1))).map((d, k) => {
        const list = food.planned[d] ?? []
        return (
          <div key={d}>
            <SectionTitle action={<LinkButton to={`/log?plan=${d}`} size="sm" variant="ghost" icon="plus" aria-label={`Add food to ${DAY.format(parseYmd(d))}`}>Add</LinkButton>}>{k ? DAY.format(parseYmd(d)) : 'Tomorrow'}</SectionTitle>
            {list.length > 0 && <Card className="py-1!"><ul className="divide-y divide-line">{list.map((x) => <li key={x.id} className="flex items-center gap-2 py-1.5"><p className="min-w-0 flex-1"><span className="block font-semibold">{x.name}</span>{!hide && <span className="block text-sm text-muted">{x.kcal.toLocaleString()} kcal, {x.protein} g protein</span>}</p><button aria-label={`Take ${x.name} off the plan`} className="flex size-11 items-center justify-center text-muted" onClick={() => setFood((f) => unplan(f, d, x.id))}><Icon name="x" size={18} /></button></li>)}</ul></Card>}
          </div>
        )
      })}
      <LinkButton to="/shopping" block icon="list">Shopping list</LinkButton>
    </Screen>
  )
}
