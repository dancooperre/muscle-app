import { useState } from 'react'
import { adviceOf, behindOf, showResult, timedBy, type Results } from '../lib/results'
import { extrasFor, phaseOf, preWeek, volumeFor, type Phase } from '../lib/season'
import { positionOf, sportFocus, type Lead, type SportPick } from '../lib/sportplan'
import { toast } from '../lib/toast'
import type { Profile, Units } from '../lib/types'
import { ymd } from '../lib/week'
import { useStore } from '../store'
import { Badge, Button, Card, LinkButton, Why, cx } from './ui'

type Pick = Lead | 'mix'
const LEADS: Record<Pick, { label: string; short: string }> = {
  speed: { label: 'Speed first', short: 'More leg work and sprints.' },
  stamina: { label: 'Stamina first', short: 'More running, with the normal amount of lifting.' },
  muscle: { label: 'Muscle first', short: 'More room for lifting, with less running and sprinting.' },
  mix: { label: 'Normal mix', short: 'What your position needs, with extra for what your times are behind in.' },
}
const withLead = (p: Profile, pick: SportPick, l: Pick): Profile => { const sport: SportPick = { ...pick, on: true }; delete sport.lead; return { ...p, sport: l === 'mix' ? sport : { ...sport, lead: l } } }

/** What a choice means for their week, worked out by the same code that builds the week. */
function lines(q: Profile, results: Results, phase: Phase | undefined, units: Units, today: string, custom: boolean): string[] {
  const out: string[] = [], lead = q.sport?.lead
  if (custom) out.push('Lifting: your own plan stays the way you made it.')
  else {
    const legs = lead === 'speed' ? `leg exercises that make you faster come first after the big lifts${sportFocus(q) !== q.focus ? ', and leg exercises get 4 sets' : ''}` : sportFocus(q) !== q.focus ? 'the big lifts first, then what your position needs, and leg exercises get 4 sets' : undefined
    const vol = volumeFor(q, today)
    out.push(`Lifting: ${legs ?? 'the big lifts first, then what your position needs'}${vol === 'more' ? '. Big lifts get one more set when it fits your time' : vol === 'less' ? '. Shorter workouts, because you are in season' : ''}.`)
  }
  if (phase) for (const x of extrasFor(q, phase, { units, week: preWeek(q.sport, today), behind: behindOf(q, results) })) if (x.id !== 'rest') out.push(`${x.title}: ${x.times.charAt(0).toLowerCase()}${x.times.slice(1)}.`)
  return out
}

/** How much goes to legs and sprints, running or muscle. Their times give the advice, and only they change it. */
export default function LeadCard({ p, onSport }: { p: Profile; /** the season question is on this page already */ onSport?: boolean }) {
  const { results, units, setAnswer, customPlan } = useStore(), pick = p.sport, x = positionOf(pick), now: Pick = pick?.lead ?? 'mix'
  const advice = adviceOf(p, results), [sel, setSel] = useState<Pick>()
  if (!pick || !x || p.age < 14) return null
  const today = ymd(new Date()), phase = phaseOf(pick, today), at = sel ?? now, dirty = at !== now || !pick.on
  const use = () => { setAnswer('sport', withLead(p, pick, at).sport!); setSel(undefined); toast(`${LEADS[at].label}. Your plan follows it now.`) }
  return (
    <Card help="lead" tone={advice && advice.lead !== now ? 'hero' : 'default'}>
      <h2 className="text-lg font-bold">What should your plan put first?</h2>
      {advice ? (
        <div className="mt-1 text-sm"><p>Your times say: <b>{LEADS[advice.lead].label.toLowerCase()}</b>.</p>
          <ul className="mt-1 space-y-0.5 text-muted">{advice.from.map(({ t, r, c }) => <li key={t.id}>{t.label}: {showResult(t, r.v, units)}{timedBy(t, r) ? ` (${timedBy(t, r)})` : ''}, {c.level === 'there' ? 'as fast as the group we compare with, or faster' : `compared with ${showResult(t, c.usual.v, units)}`}.</li>)}</ul></div>
      ) : <p className="mt-1 text-sm text-muted">Add a time we can compare fairly, and we tell you what we would pick. Or choose yourself.</p>}
      <div role="group" aria-label="What should your plan put first?" className="mt-3 space-y-2">
        {(Object.keys(LEADS) as Pick[]).map((l) => (
          <button key={l} aria-pressed={at === l} onClick={() => setSel(l)} className={cx('block min-h-14 w-full rounded-2xl border px-4 py-2 text-left transition active:scale-[.99]', at === l ? 'border-accent bg-accent/15' : 'border-line bg-surface2')}>
            <span className="flex flex-wrap items-center gap-2"><span className={cx('font-semibold', at === l && 'text-accent')}>{LEADS[l].label}</span>{advice?.lead === l && <Badge tone="accent">Our pick</Badge>}{now === l && pick.on && <Badge>Now</Badge>}</span>
            <span className="block text-sm text-muted">{LEADS[l].short}</span>
          </button>
        ))}
      </div>
      <div className="mt-3 rounded-2xl bg-surface2 p-3 text-sm" aria-live="polite">
        <p className="font-semibold">{dirty ? 'Your week would be' : 'Your week now'}</p>
        <ul className="mt-1 list-disc space-y-1 pl-5">{lines(withLead(p, pick, at), results, phase, units, today, !!customPlan).map((t) => <li key={t}>{t}</li>)}</ul>
        <p className="mt-2 text-muted">Your workout days and your food goal stay the same.</p>
        {!phase && <><p className="mt-2 text-muted">Say if you are in season{onSport ? ' above' : ''}, and we plan your running and sprints too.</p>{!onSport && <LinkButton to="/sport" size="sm" className="mt-2">Set my season</LinkButton>}</>}
      </div>
      {dirty && <Button block className="mt-3" onClick={use}>{at === 'mix' ? (pick.on ? 'Use the normal mix' : 'Build my workouts this way') : `Yes, put ${at} first`}</Button>}
      <Why>Sprints together with lifting and jumps made players of football, soccer and rugby faster in a review of studies. For runners, lifting 2 or 3 times a week helped them run with less effort, without getting heavier. More of one thing leaves less energy for another, so the plan moves the balance and not the total. If you are behind in both speed and stamina, the bigger gap goes first. Every change waits for your tap.</Why>
    </Card>
  )
}
