import { FEEL, type Feel } from '../lib/prices'
import type { Profile } from '../lib/types'
import { ymd } from '../lib/week'
import { useStore } from '../store'
import { Chip } from './ui'

/** How money for food is this month. It only changes how cheap the meals are that we suggest. */
export default function MoneyChips({ p }: { p: Profile }) {
  const { food, setFood } = useStore(), now = food.money?.was === p.budget ? food.money?.feel : undefined
  return (
    <>
      <div role="group" aria-label="Money for food" className="mt-2 flex flex-wrap gap-2">{(Object.keys(FEEL) as Feel[]).map((k) => <Chip key={k} on={now === k} onClick={() => setFood((f) => ({ ...f, money: { feel: k, at: ymd(new Date()), was: p.budget } }))}>{FEEL[k].label}</Chip>)}</div>
      <p role="status" className="mt-2 text-sm text-muted empty:hidden">{now && FEEL[now].then}{(now === 'very' || now === 'tight') && ' It never changes how much you should eat. In the US, you can call 211 to find free food, SNAP and school meals near you.'}</p>
    </>
  )
}
