import { useEffect, useMemo, useState } from 'react'
import type { Food } from '../data/foods'
import { aimText, clock, dayTalk, hoursOf, minsOf, nowMins, paceAt, pointsOf, snacksFor, type Point } from '../lib/dayline'
import { DEFAULT_REMIND, mealTimes } from '../lib/reminders'
import type { Profile } from '../lib/types'
import { useEat } from '../lib/useEat'
import { useStore } from '../store'
import FoodSheet from './FoodSheet'
import { Button, Card, LinkButton, Segmented, Why } from './ui'

/** The time, looked at again every minute and when the app comes back. */
function useNow(): Date {
  const [now, set] = useState(() => new Date())
  useEffect(() => {
    const go = () => { if (!document.hidden) set(new Date()) }
    const t = window.setInterval(go, 60000)
    document.addEventListener('visibilitychange', go)
    return () => { clearInterval(t); document.removeEventListener('visibilitychange', go) }
  }, [])
  return now
}
type What = 'kcal' | 'protein'

/** Today's goal as a line that climbs, words that fit the moment, and what to eat next. */
export default function DayLine({ p }: { p: Profile }) {
  const eat = useEat(p), now = useNow(), planner = useStore((s) => s.planner)
  const times = { ...DEFAULT_REMIND, ...planner.times }, min = nowMins(now), day = now.getDate()
  const [what, setWhat] = useState<What>('kcal')
  const [open, setOpen] = useState<Food>()
  const { hide, minor, easy, meals, had, target } = eat
  const shaken = eat.day.log.some((x) => x.kind === 'shake'), ticks = [...meals.map((m) => ({ id: m.id, name: m.name, on: !!eat.day.meals[m.id] })), { id: 'shake', name: 'Shake', on: shaken }]
  const words = hide || easy, done = ticks.filter((t) => t.on).length
  const pace = paceAt(min - 30, meals, eat.shake.totals.kcal, times) // half an hour late is not behind
  const talk = dayTalk({ goal: p.goal, had, target, min, pace, times, minor, quiet: words, day, shake: !shaken, ...(words ? { part: easy && !hide ? had.protein / target.protein : done / ticks.length } : {}) })
  const snacks = useMemo(() => (talk.snack ? snacksFor(talk.snack, p, day) : []), [talk.snack, p, day])
  const points = pointsOf(eat.day, meals, times, eat.date), show: What = easy ? 'protein' : what
  const short = (f: Food) => f.name.replace(/,.*$/, '')
  return (
    <Card help="day">
      <p className="text-xs font-semibold uppercase tracking-widest text-muted">Your day</p>
      <div role="status"><h2 className="mt-1 text-xl font-extrabold leading-tight">{talk.title}</h2><p className="mt-1 text-sm">{talk.text}</p></div>
      {hide ? (
        <ul aria-label={`${done} of ${ticks.length} done today`} className="mt-4 flex flex-wrap gap-1.5">
          {ticks.map((t) => <li key={t.id} className="min-w-[3.5rem] flex-1"><span aria-hidden className={`block h-3 rounded-full transition-colors duration-500 ${t.on ? 'bg-accent' : 'bg-surface2'}`} /><span className="mt-1 block text-center text-xs text-muted">{t.name}<span className="sr-only">{t.on ? ', done' : ', not yet'}</span></span></li>)}
        </ul>
      ) : (
        <>
          {!easy && <div className="mt-4"><Segmented label="What the line shows" value={what} onChange={setWhat} options={[{ v: 'kcal', label: 'Calories' }, { v: 'protein', label: 'Protein' }]} /></div>}
          <Line points={points} what={show} goal={target[show]} min={min} times={times} meals={meals.map((m) => m[show])} shake={eat.shake.totals[show]} />
          {!easy && <p className="mt-1 text-xs font-semibold">{aimText(p.goal)}</p>}
          {points.length > 0 && <Why label="What you had today"><span className="block">{points.map((x, k) => <span key={k} className="block">{clock(x.min)}: {x.name}, {Math.round(x.kcal - (points[k - 1]?.kcal ?? 0)).toLocaleString()} kcal, {Math.round(x.protein - (points[k - 1]?.protein ?? 0))} g protein</span>)}</span></Why>}
        </>
      )}
      <LinkButton to="/meal" variant="primary" block icon="plus" className="mt-4">Log a meal</LinkButton>
      {snacks.length > 0 && (
        <div className="mt-4 rounded-2xl bg-surface2 p-3">
          <p className="text-sm font-bold">{talk.snackTitle}</p>
          {minor ? <p className="mt-1 text-sm">{snacks.map(short).join(', ')}.</p> : <div className="mt-2 flex flex-wrap gap-2">{snacks.map((f) => <Button key={f.id} size="sm" variant="secondary" onClick={() => setOpen(f)}>{short(f)}</Button>)}</div>}
          <div className="mt-2 flex flex-wrap gap-2">{!shaken && talk.snack !== 'light' && <LinkButton to="/shake" size="sm">Your shake</LinkButton>}{talk.snack !== 'light' && <LinkButton to="/meals?size=snack" size="sm">More snacks</LinkButton>}</div>
        </div>
      )}
      {open && <FoodSheet food={open} p={p} date={eat.date} hide={hide} onClose={() => setOpen(undefined)} />}
    </Card>
  )
}

/** One line, one goal. The shapes stretch with the screen, the words are real text so they follow the text size. */
function Line({ points, what, goal, min, times, meals, shake }: { points: Point[]; what: What; goal: number; min: number; times: { wake: string; sleep: string; shake: string }; meals: number[]; shake: number }) {
  const h = hoursOf(times), from = Math.min(h.from, points[0]?.min ?? h.from), to = Math.max(h.to, points[points.length - 1]?.min ?? 0), had = points[points.length - 1]?.[what] ?? 0
  const top = Math.max(goal * 1.18, had * 1.12), unit = what === 'kcal' ? 'kcal' : 'g protein'
  const x = (m: number) => (Math.min(1, Math.max(0, (m - from) / Math.max(1, to - from))) * 100), y = (v: number) => 100 - (v / top) * 100
  const here = Math.min(to, Math.max(from, min))
  const step = (list: [number, number][], end: number) => { let d = `M0 ${y(0)}`; for (const [m, v] of list) d += `H${x(m)}V${y(v)}`; return `${d}H${x(end)}` }
  // the usual day: every meal and the shake at their normal time
  const at = mealTimes(meals.length, times.wake, times.sleep).map((t, k) => [minsOf(t), meals[k]] as [number, number]).concat([[minsOf(times.shake), shake]]).sort((a, b) => a[0] - b[0])
  let sum = 0
  const usual = step(at.map(([m, v]) => [m, (sum += v)]), to)
  const line = step(points.map((q) => [q.min, q[what]]), Math.max(here, points[points.length - 1]?.min ?? 0))
  const cx = x(Math.max(here, points[points.length - 1]?.min ?? 0)), cy = y(had)
  return (
    <figure className="mt-3">
      <div role="img" aria-label={`${Math.round(had).toLocaleString()} of ${Math.round(goal).toLocaleString()} ${unit} so far today.`} className="relative h-36">
        <svg viewBox="0 0 100 100" preserveAspectRatio="none" className="absolute inset-0 size-full overflow-visible" aria-hidden>
          <line x1="0" x2="100" y1="100" y2="100" className="stroke-line" vectorEffect="non-scaling-stroke" />
          <path d={usual} fill="none" className="stroke-muted" strokeWidth="1.5" strokeDasharray="3 4" opacity=".7" vectorEffect="non-scaling-stroke" />
          <line x1="0" x2="100" y1={y(goal)} y2={y(goal)} className="stroke-text" strokeWidth="1.5" vectorEffect="non-scaling-stroke" />
          <path d={`${line}V100H0Z`} className="fill-accent" opacity=".14" />
          <path d={line} fill="none" className="stroke-accent" strokeWidth="3" strokeLinejoin="round" vectorEffect="non-scaling-stroke" />
        </svg>
        <span aria-hidden className="absolute left-0 -translate-y-full pb-0.5 text-xs font-semibold" style={{ top: `${y(goal)}%` }}>Goal {Math.round(goal).toLocaleString()}</span>
        <span aria-hidden className="absolute size-3.5 -translate-x-1/2 -translate-y-1/2 rounded-full border-2 border-surface bg-accent" style={{ left: `${cx}%`, top: `${cy}%` }} />
        {had > 0 && <span aria-hidden className={`absolute rounded-md bg-surface px-1 text-sm font-extrabold tabular-nums ${cx > 55 ? '-translate-x-full' : ''}`} style={{ left: `calc(${cx}% + ${cx > 55 ? '-0.7rem' : '0.7rem'})`, top: `${Math.min(82, Math.max(0, cy + 3))}%` }}>{Math.round(had).toLocaleString()}</span>}
      </div>
      <figcaption className="mt-1 text-xs text-muted"><span className="flex justify-between"><span>{clock(from)}</span><span>{clock((from + to) / 2)}</span><span>{clock(to)}</span></span><span className="mt-1 block">Solid line: today. Dashed line: your usual day.</span></figcaption>
    </figure>
  )
}
