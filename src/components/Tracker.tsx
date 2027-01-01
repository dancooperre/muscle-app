import { STEP } from '../lib/simple'
import { weekGain } from './WeightCheck'
import type { ReactNode } from 'react'
import { eaten } from '../lib/food'
import { AbsButton } from './AbsButton'
import type { Profile } from '../lib/types'
import { weekCount } from '../lib/history'
import { shortDate } from '../lib/timeset'
import { maxDue } from '../lib/typedmax'
import { fmtWeight } from '../lib/units'
import { useEat } from '../lib/useEat'
import { addDays, parseYmd, ymd, type DayPlan } from '../lib/week'
import { weekTrend } from '../lib/trend'
import { isComplete, useStore } from '../store'
import { TrackBar, useBadges } from './badges'
import StreakRow from './Streak'
import { MaxButton, WeighButton } from './QuickAdd'
import Icon from './Icon'
import { streakOf, streakTitle } from '../lib/streak'
import { Button, Card, LinkButton } from './ui'

const R = 34, LEN = 2 * Math.PI * R
/** One ring that fills up. Past the goal it stays full. */
function Ring({ part, label, big, small, done }: { part: number; label: string; big: string; small: string; done?: boolean }) {
  const p = Math.min(1, Math.max(0, part))
  return (
    <div className="min-w-0 text-center" role="img" aria-label={`${label}: ${big} ${small}`}>
      <div className="relative mx-auto aspect-square w-full max-w-28">
        <svg viewBox="0 0 80 80" className="size-full -rotate-90" aria-hidden>
          <circle cx="40" cy="40" r={R} fill="none" strokeWidth="8" className="stroke-surface2" />
          <circle cx="40" cy="40" r={R} fill="none" strokeWidth="8" strokeLinecap="round" strokeDasharray={LEN} strokeDashoffset={LEN * (1 - p)} className="ring-fill stroke-accent" opacity={p > 0 ? 1 : 0} />
        </svg>
        <span aria-hidden className="absolute inset-0 flex flex-col items-center justify-center leading-none"><span className={`text-[min(1.25rem,6vw)] font-extrabold tabular-nums ${done ? 'text-accent' : ''}`}>{big}</span><span className="mt-1 text-[min(.6875rem,3.2vw)] text-muted">{small}</span></span>
      </div>
      <p aria-hidden className="mt-1.5 truncate text-xs font-semibold">{label}</p>
    </div>
  )
}

/** The first thing people see: today, this week and the next badge, with the buttons they need most. */
export default function Tracker({ p, days, onOpen }: { p: Profile; days: DayPlan[]; /** the simple layout: only the rings and the streak, and a tap opens the day */ onOpen?: () => void }) {
  const s = useStore(), { weights, units, prefs, planner, setPlanner, setStrength } = s
  const eat = useEat(p), badges = useBadges(), today = eat.date
  const lifts = days.filter((d) => d.focus !== 'Rest'), trained = weekCount(s, days[0].date)
  const ticked = eat.meals.filter((m) => eat.day.meals[m.id]).length
  const had = eaten(eat.day), wDays = Object.keys(weights).filter((d) => d <= today).sort(), last = wDays[wDays.length - 1]
  const change = STEP.spans ? weekGain(weights, today) : weekTrend(weights, today).change, late = !last || last <= ymd(addDays(parseYmd(today), -7))
  const due = isComplete(p) && maxDue({ start: badges.source.planner.since ?? s.programStart, maxes: s.maxes, typed: s.typedMax, quiet: planner.asked.max6, today })
  const quiet = () => setPlanner((x) => ({ asked: { ...x.asked, max6: today } }))
  const rings: ReactNode[] = [
    ...(eat.hide ? [<Ring key="m" label="Meals" part={ticked / eat.meals.length} big={String(ticked)} small={`of ${eat.meals.length}`} done={ticked >= eat.meals.length} />] : [
      <Ring key="k" label="Calories" part={had.kcal / eat.target.kcal} big={Math.round(had.kcal).toLocaleString()} small={`of ${eat.target.kcal.toLocaleString()}`} done={had.kcal >= eat.target.kcal} />,
      <Ring key="p" label="Protein" part={had.protein / eat.target.protein} big={`${Math.round(had.protein)} g`} small={`of ${eat.target.protein}`} done={had.protein >= eat.target.protein} />,
    ]),
    <Ring key="w" label="Workouts" part={lifts.length ? trained / lifts.length : 1} big={String(trained)} small={`of ${lifts.length} this week`} done={trained >= lifts.length} />,
  ]
  if (onOpen) return (
    <Card tone="hero" help="tracker">
      <h2 className="sr-only">Your tracker</h2>
      <button type="button" aria-label="See your day" onClick={onOpen} className={`grid w-full gap-3 ${rings.length > 2 ? 'grid-cols-3' : 'grid-cols-2'}`}>{rings}</button>
      {prefs.streak !== false && <button type="button" onClick={onOpen} data-help="streak" className="-mb-2 mt-2 flex min-h-11 w-full items-center gap-2 border-t border-line text-left"><Icon name="flame" size={20} className="text-accent" /><span className="flex-1 font-bold">{streakTitle(streakOf(s, today).now)}</span><span className="text-sm text-muted">Your day</span><Icon name="chevron" size={16} className="text-muted" /></button>}
    </Card>
  )
  return (
    <Card tone="hero" help="tracker">
      <h2 className="sr-only">Your tracker</h2>
      <div className={`grid gap-3 ${rings.length > 2 ? 'grid-cols-3' : 'grid-cols-2'}`}>{rings}</div>
      {prefs.streak !== false && <StreakRow days={days} today={today} />}
      {prefs.streaks !== false && <div className="mt-5"><TrackBar track={badges.workouts} title="Your next badge" /><LinkButton to="/badges" size="sm" variant="ghost" className="mt-2">All my badges</LinkButton></div>}
      <div className="mt-5 flex items-center justify-between gap-3 border-t border-line pt-4">
        <div className="min-w-0"><p className="font-bold">{last ? fmtWeight(weights[last], units) : 'No weigh-in yet'}{change !== undefined && Math.abs(change) >= 0.05 && !late && <span className="ml-2 text-sm font-semibold text-muted">{change > 0 ? 'up' : 'down'} {fmtWeight(Math.abs(change), units)} this week</span>}</p>
          <p className="text-sm text-muted">{!last ? 'Your weight shows if you eat enough.' : late ? `Last weigh-in: ${shortDate(last)}. Time for a new one.` : `Last weigh-in: ${last === today ? 'today' : shortDate(last)}`}</p></div>
        <span className="shrink-0 whitespace-nowrap"><WeighButton /></span>
      </div>
      <div className="mt-3 grid grid-cols-[repeat(auto-fit,minmax(min(100%,7rem),1fr))] gap-2" data-help="quick">
        <MaxButton block /><LinkButton to="/exercises" size="sm" icon="play" block>Watch how</LinkButton>
        <LinkButton to="/mine" size="sm" icon="edit" block>My plan</LinkButton><LinkButton to="/workout" size="sm" icon="workout" block>Workout</LinkButton>
        <AbsButton size="sm" />
        <LinkButton to="/scan" size="sm" icon="barcode" block>Scan a food</LinkButton>
      </div>
      {due && (
        <div className="mt-4 rounded-2xl bg-surface2 p-3">
          <p className="font-bold">Half a year since your last maxes</p><p className="mt-1 text-sm">New maxes show how far you have come, and make your next weights fit better.</p>
          <div className="mt-3 flex flex-wrap gap-2"><Button size="sm" onClick={() => { setStrength({ since: today }); quiet() }}>Test in this week's workouts</Button><MaxButton label="Type them in" icon="edit" /><Button size="sm" variant="ghost" onClick={quiet}>Not now</Button></div>
        </div>
      )}
    </Card>
  )
}

/** "Half a year since your last maxes" on its own, for the simple layout. */
export function MaxDue({ p }: { p: Profile }) {
  const s = useStore(), badges = useBadges(), today = ymd(new Date())
  if (!isComplete(p) || !maxDue({ start: badges.source.planner.since ?? s.programStart, maxes: s.maxes, typed: s.typedMax, quiet: s.planner.asked.max6, today })) return null
  const quiet = () => s.setPlanner((x) => ({ asked: { ...x.asked, max6: today } }))
  return (
    <Card>
      <h2 className="font-bold">Half a year since your last maxes</h2><p className="mt-1 text-sm">New maxes show how far you have come, and make your next weights fit better.</p>
      <div className="mt-3 flex flex-wrap gap-2"><Button size="sm" onClick={() => { s.setStrength({ since: today }); quiet() }}>Test in this week's workouts</Button><MaxButton label="Type them in" icon="edit" /><Button size="sm" variant="ghost" onClick={quiet}>Not now</Button></div>
    </Card>
  )
}
