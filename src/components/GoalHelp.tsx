import { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { extrasOn, sessionKey } from '../lib/another'
import { getExercise } from '../data/exercises'
import { OUT, boostDay, boostOn, helpFor, nextOffer, offerFor, quietKey, restOn, type Help, type HelpOffer } from '../lib/goalhelp'
import { goalName, type MyGoal } from '../lib/mygoals'
import { isStarted } from '../lib/session'
import { toast } from '../lib/toast'
import type { Profile } from '../lib/types'
import { useGp } from '../lib/useGp'
import { parseYmd } from '../lib/week'
import { useStore } from '../store'
import { useGoals } from './Goals'
import { Button, Card, Chip, Why } from './ui'

const dayName = (d: string, today: string) => (d === today ? 'Today' : parseYmd(d).toLocaleDateString(undefined, { weekday: 'long' }))
const words = (h: Help): string => (h.kind === 'out' ? `${OUT[h.act].title}, about ${OUT[h.act].mins} minutes` : h.kind === 'lift' ? `A short extra workout, about 25 minutes: ${getExercise(h.exId).name.toLowerCase()} practice and 2 small exercises that help it` : 'One extra workout, at most 30 minutes, for muscles that are rested')

/** Pick a day, or say no. Nothing is added without the tap. */
function Offer({ o, today, onNo }: { o: HelpOffer; today: string; onNo: () => void }) {
  const { setPlanner, dropDraft } = useStore(), [day, setDay] = useState(o.days[0].date), days = o.days.slice(0, 4).sort((a, b) => (a.date < b.date ? -1 : 1)), at = o.days.find((d) => d.date === day) ?? o.days[0]
  const add = () => { dropDraft(sessionKey(at.date, 2)); setPlanner((x) => ({ boosts: { ...x.boosts, [at.date]: o.goal.id } })); toast(`Added for ${at.date === today ? 'today' : at.name}`) }
  return (
    <>
      <p className="mt-1 text-sm">{o.why}</p>
      <p className="mt-2 font-semibold">{words(o.help)}.</p>
      {o.help.kind === 'out' && <p className="mt-1 text-sm text-muted">{OUT[o.help.act].how}</p>}
      <p className="mt-3 text-sm font-semibold">Which day?</p>
      <div role="group" aria-label="Which day?" className="mt-1 flex flex-wrap gap-2">{days.map((d) => <Chip key={d.date} on={d.date === at.date} onClick={() => setDay(d.date)}>{dayName(d.date, today)}</Chip>)}</div>
      <p className="mt-2 text-sm text-muted">{at.rest ? 'You have no workout that day.' : 'It comes after your normal workout, or skip it if you are tired.'}{at.light ? ' It is lighter, because the same muscles work the day before or after.' : ''}</p>
      <div className="mt-3 flex flex-wrap gap-2"><Button size="sm" onClick={add}>Add it to my week</Button><Button size="sm" variant="ghost" onClick={onNo}>Not now</Button></div>
      <Why>We only offer this when a goal is behind, and at most once a week, so you keep your rest days. Your normal workouts stay the same. Skip it any time: it never counts as missed.</Why>
    </>
  )
}

function useHelp(p: Profile) {
  const s = useStore(), { gp, loadout } = useGp(p), { list, today, open } = useGoals()
  return { s, gp, loadout, list, today, open }
}

/** On the Plan tab: the extra workout of today, or one offer. */
export function GoalHelpCard({ p, only }: { p: Profile; only?: 'news' | 'ask' }) {
  const { s, gp, loadout, list, today, open } = useHelp(p)
  if (boostOn(s.planner, list, today)) return only === 'ask' ? null : <BoostToday p={p} />
  if (only === 'news') return null
  const o = nextOffer(open.map((x) => x.goal), s, p, gp, loadout, today)
  if (!o) return null
  return (
    <Card tone="hero" help="goalhelp">
      <p className="text-xs font-semibold uppercase tracking-widest text-accent">Help with a goal</p>
      <h2 className="mt-1 break-words text-lg font-bold leading-snug">{goalName(o.goal, s.units)}</h2>
      <Offer key={o.goal.id} o={o} today={today} onNo={() => s.setPlanner((x) => ({ asked: { ...x.asked, [quietKey(o.goal.id)]: today } }))} />
    </Card>
  )
}

/** Today's extra for a goal. On a workout day it waits until the normal workout is done. */
export function BoostToday({ p, onGo }: { p: Profile; onGo?: () => void }) {
  const { s, list, today } = useHelp(p), nav = useNavigate(), g = boostOn(s.planner, list, today), h = g && helpFor(g, p.injuries)
  if (!g || !h || extrasOn(s.sessions, today).some(isStarted)) return null
  const out = h.kind === 'out' ? OUT[h.act] : undefined
  if (out && s.logs.some((l) => l.date === today && l.activity === out.log)) return null
  const main = s.sessions[today], rest = restOn(s, p, today), ready = rest || !!main?.finishedAt || s.logs.some((l) => l.date === today && l.lift?.counts)
  return (
    <Card tone="hero" help="goalhelp">
      <p className="text-xs font-semibold uppercase tracking-widest text-accent">Extra for your goal</p>
      <h2 className="mt-1 break-words text-lg font-bold leading-snug">{goalName(g, s.units)}</h2>
      <p className="mt-1 text-sm">{words(h)}.</p>
      {out && <p className="mt-1 text-sm text-muted">{out.how}</p>}
      <div className="mt-3 flex flex-wrap gap-2">
        {out ? <Button size="sm" onClick={() => { s.addLog({ date: today, activity: out.log, mins: out.mins, feel: 'okay' }); toast('Logged. Well done!') }}>I did it</Button>
          : ready && <Button size="sm" onClick={() => (onGo ? onGo() : nav('/workout', { state: { train: today } }))}>See the extra workout</Button>}
        <Button size="sm" variant="ghost" onClick={() => remove(today)}>Not today, take it off</Button>
      </div>
      <p className="mt-2 text-sm text-muted">{out || rest ? 'Tired? Skip it. It never counts as missed.' : ready ? 'Your normal workout is done, so this is only if you feel good.' : 'Do your normal workout first. This one opens when it is done.'}</p>
    </Card>
  )
}
const remove = (date: string) => { useStore.getState().setPlanner((x) => ({ boosts: Object.fromEntries(Object.entries(x.boosts ?? {}).filter(([d]) => d !== date)) })); toast('Taken off your week') }

/** Under a goal on the goals page: when the extra is planned, or a button to add one. */
export function GoalHelpLine({ g, p }: { g: MyGoal; p: Profile }) {
  const { s, gp, loadout, today } = useHelp(p), [open, setOpen] = useState(false), day = boostDay(s.planner, g.id, today)
  if (day) return <div className="mt-2 flex flex-wrap items-center justify-between gap-2 text-sm"><span className="font-semibold text-accent">Extra planned: {day === today ? 'today' : dayName(day, today)}</span><Button size="sm" variant="ghost" onClick={() => remove(day)}>Take it off</Button></div>
  const o = offerFor(g, s, p, gp, loadout, today)
  if (!o) return null
  return open ? <div className="mt-2 rounded-2xl bg-surface2 p-3"><Offer o={o} today={today} onNo={() => setOpen(false)} /></div> : <Button size="sm" variant="secondary" className="mt-2" onClick={() => setOpen(true)}>Help me get there</Button>
}
