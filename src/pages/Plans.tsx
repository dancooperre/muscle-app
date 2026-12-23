import { useState } from 'react'
import { Navigate, useNavigate } from 'react-router-dom'
import { Badge, Button, Card, LinkButton, Row, Screen, SectionTitle, Why } from '../components/ui'
import Icon from '../components/Icon'
import { GOAL_LABEL, weeklyGainRange, weeklyLossRange } from '../lib/nutrition'
import { chooseSplit, liftDays } from '../lib/plan'
import { allPlans, bestPlan, healthyRange } from '../lib/plans'
import { isMinor } from '../lib/shakes'
import { sportText } from '../lib/sportplan'
import { NO_TUNING, targetsFor, type Tuning } from '../lib/tuning'
import type { Goal, Profile, Units } from '../lib/types'
import { fmtWeight } from '../lib/units'
import { ymd } from '../lib/week'
import { isComplete, useStore } from '../store'

type Line = [string, string, string]
const pace = (p: Profile, u: Units): string => {
  if (p.goal === 'same') return 'About the same'
  const r = p.goal === 'cut' ? weeklyLossRange(p.weightKg) : weeklyGainRange(p.weightKg)
  return `${p.goal === 'cut' ? 'Lose' : 'Gain'} ${fmtWeight(p.goal === 'max' ? r.max : r.min, u)}${p.goal === 'max' ? '' : ` to ${fmtWeight(r.max, u)}`}`
}

/** Every plan next to each other. A tap shows what would change, and nothing changes before "Use this plan". */
export default function Plans() {
  const nav = useNavigate()
  const { profile, units, tuning, food, customPlan, fullPlan, setAnswer, setTuning } = useStore()
  const [open, setOpen] = useState<string>()
  const [undo, setUndo] = useState<{ profile: Partial<Profile>; tuning: Tuning; text: string }>()
  if (!isComplete(profile)) return <Navigate to="/quiz" replace />
  const p = profile, today = ymd(new Date()), hide = isMinor(p) || !!food.hideNumbers, best = bestPlan(p)
  const use = (change: { goal: Goal } | { daysPerWeek: number }, text: string) => {
    setUndo({ profile: { goal: p.goal, daysPerWeek: p.daysPerWeek }, tuning, text })
    if ('goal' in change) setAnswer('goal', change.goal)
    else setAnswer('daysPerWeek', change.daysPerWeek)
    setOpen(undefined); scrollTo(0, 0)
  }
  const lines = (q: Profile): Line[] => {
    const a = targetsFor(p, tuning, today), b = targetsFor(q, q.goal === p.goal ? tuning : NO_TUNING, today), split = (x: Profile) => `${liftDays(x)} days, ${chooseSplit(x.level, liftDays(x)).name}`
    return [
      ...(hide ? [] : [['Calories', a.kcal.toLocaleString(), b.kcal.toLocaleString()], ['Protein', `${a.protein} g`, `${b.protein} g`], ['Weight a week', pace(p, units), pace(q, units)]] as Line[]),
      ...(customPlan ? [] : [['Lifting', split(p), split(q)] as Line]),
      ...(p.goal === 'cut' || q.goal === 'cut' ? [['Cardio', p.goal === 'cut' ? 'Yes, on rest days' : 'No', q.goal === 'cut' ? 'Yes, on rest days' : 'No'] as Line] : []),
    ]
  }
  const healthy = healthyRange(p.heightCm)
  return (
    <Screen kicker="Your plan" title="All plans" subtitle="Tap one to see what would change. Nothing changes until you say yes." action={<LinkButton to="/plan" size="sm" icon="back">Plan</LinkButton>}>
      {undo && (
        <Card tone="hero"><div role="status"><p className="font-bold">{undo.text}</p><p className="mt-1 text-sm">Your next workouts, food and shake follow it.</p></div>
          <div className="mt-3 flex flex-wrap gap-2"><LinkButton to="/plan" size="sm">See my plan</LinkButton><Button size="sm" variant="ghost" icon="undo" onClick={() => { setTuning(undo.tuning, undo.profile); setUndo(undefined) }}>Undo</Button></div></Card>
      )}
      <div data-help="plans">
        <SectionTitle>Your goal</SectionTitle>
        <div className="space-y-3">
          {allPlans(p).map((x) => (
            <Card key={x.goal} tone={x.now ? 'hero' : 'default'}>
              <button className="flex min-h-11 w-full items-start gap-3 text-left" aria-expanded={open === x.goal} onClick={() => setOpen(open === x.goal ? undefined : x.goal)}>
                <span className="min-w-0 flex-1"><span className="flex flex-wrap items-center gap-2"><span className="text-lg font-bold">{GOAL_LABEL[x.goal]}</span>{x.now && <Badge tone="accent">Your plan</Badge>}{x.best && <Badge>Our pick for you</Badge>}{x.no && <Badge>Not open</Badge>}</span>
                  <span className="mt-0.5 block text-sm text-muted">{x.who}</span></span>
                <Icon name={open === x.goal ? 'up' : 'down'} size={20} className="mt-1 shrink-0 text-muted" />
              </button>
              {open === x.goal && (
                <div className="rise">
                  {x.no ? <p className="mt-3 rounded-2xl bg-surface2 p-3 text-sm">{x.no}</p> : <>
                    <h3 className="mt-3 font-semibold">What you need to do</h3>
                    <ul className="mt-1 space-y-1 text-sm">{x.todo.map((t) => <li key={t} className="flex gap-2"><Icon name="check" size={16} className="mt-0.5 shrink-0 text-accent" /><span>{t}</span></li>)}</ul>
                    {x.best && <p className="mt-3 text-sm text-muted">{best.why}</p>}
                    {!x.now && <><Compare rows={lines({ ...p, goal: x.goal })} />
                      <p className="mt-3 font-semibold">Can you do this most days?</p>
                      <div className="mt-2 grid gap-2"><Button block onClick={() => use({ goal: x.goal }, `You are on "${GOAL_LABEL[x.goal]}" now.`)}>Yes, use this plan</Button><Button block variant="secondary" onClick={() => setOpen(undefined)}>Keep my plan</Button></div></>}
                  </>}
                </div>
              )}
            </Card>
          ))}
        </div>
        {!hide && <Why label="What is a normal weight for me?">For an adult of your height, {fmtWeight(healthy[0], units)} to {fmtWeight(healthy[1], units)} is called a healthy weight. It is a rough guide: it can not tell muscle from fat, so people who lift are often above it. You are {fmtWeight(p.weightKg, units)}.</Why>}
      </div>

      <div>
        <SectionTitle>Your training week</SectionTitle>
        {customPlan ? <Card><p className="text-sm">You use your own plan, so its days stay the way you made them.</p><LinkButton to="/mine" size="sm" className="mt-3">Change my own plan</LinkButton></Card> : (
          <Card className="divide-y divide-line py-1!">
            {[2, 3, 4, 5, 6].map((n) => {
              const q = { ...p, daysPerWeek: n }, s = chooseSplit(p.level, liftDays(q)), now = liftDays(p) === n, id = `days${n}`, off = liftDays(q) !== n, few = !!p.availableDays?.length && p.availableDays.length < n
              if (off) return null
              return (
                <div key={n} className="py-1">
                  <button className="flex min-h-14 w-full items-center gap-3 text-left" aria-expanded={open === id} onClick={() => setOpen(open === id ? undefined : id)}>
                    <span className="min-w-0 flex-1"><span className="flex flex-wrap items-center gap-2 font-semibold">{n} days{now && <Badge tone="accent">Your week</Badge>}</span><span className="block text-sm text-muted">{s.name}</span></span>
                    <Icon name={open === id ? 'up' : 'down'} size={20} className="shrink-0 text-muted" />
                  </button>
                  {open === id && (
                    <div className="rise pb-3"><p className="text-sm text-muted">{s.why}</p>
                      {few && !now && <p className="mt-2 text-sm">You are only available on {p.availableDays!.length} days. Change that first in your answers.</p>}
                      {!now && !few && <><Compare rows={lines(q)} /><div className="mt-3 grid gap-2"><Button block onClick={() => use({ daysPerWeek: n }, `You lift ${n} days a week now.`)}>Yes, use {n} days</Button><Button block variant="secondary" onClick={() => setOpen(undefined)}>Keep my week</Button></div></>}
                      {few && !now && <LinkButton to="/quiz?edit=available" size="sm" className="mt-2">Change my days</LinkButton>}
                    </div>
                  )}
                </div>
              )
            })}
          </Card>
        )}
      </div>

      <div>
        <SectionTitle>More ways to train</SectionTitle>
        <Card className="divide-y divide-line py-1!">
          <Row title="My full plan" value={fullPlan ? 'In use' : 'Workouts, running, food and size for months ahead'} onClick={() => nav('/full-plan')} />
          <Row title="For a sport and position" value={sportText(p.sport) ?? 'Football, soccer, basketball and more'} onClick={() => nav('/sport')} />
          <Row title="Your own plan" value={customPlan ? 'In use' : 'Build it or import it'} onClick={() => nav('/mine')} />
        </Card>
      </div>
    </Screen>
  )
}

/** Now and new, side by side. */
function Compare({ rows }: { rows: Line[] }) {
  return (
    <table className="mt-3 w-full table-fixed text-left text-sm">
      <thead><tr className="text-muted"><th className="w-[28%] py-1 font-medium"><span className="sr-only">What</span></th><th className="py-1 font-medium">Now</th><th className="py-1 font-medium">New</th></tr></thead>
      <tbody>{rows.map(([k, a, b]) => <tr key={k} className="border-t border-line align-top"><th scope="row" className="py-2 pr-2 font-medium text-muted">{k}</th><td className="py-2 pr-2 [overflow-wrap:anywhere]">{a}</td><td className={a === b ? 'py-2' : 'py-2 font-bold'}>{b}</td></tr>)}</tbody>
    </table>
  )
}
