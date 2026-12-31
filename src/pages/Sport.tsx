import { useState } from 'react'
import { Navigate } from 'react-router-dom'
import { SeasonFields, SportFields, pickOf, type Draft } from '../components/SportPicker'
import LeadCard from '../components/LeadCard'
import SeasonExtras from '../components/SeasonExtras'
import { NEED_CARD, PHASE, WHY, extrasFor, phaseOf, seasonDue } from '../lib/season'
import { SeasonAsk } from '../components/SeasonCard'
import { eatEnough } from '../lib/bodycare'
import { newId } from '../lib/food'
import { ymd } from '../lib/week'
import { toast } from '../lib/toast'
import { Badge, Button, Card, LinkButton, Screen, SectionTitle, Why, cx } from '../components/ui'
import { hasLoad, usable } from '../lib/program'
import { NEED_WORD, areasFor, knownAs, needsFor, positionOf, sizeUp, sportFocus, sportText, type SportPick } from '../lib/sportplan'
import { fmtWeight, kgToLb, lbToKg } from '../lib/units'
import { useGp } from '../lib/useGp'
import { ranked, tabOf } from '../lib/picker'
import { EXERCISES, type Pattern } from '../data/exercises'
import type { Profile } from '../lib/types'
import { isComplete, useStore } from '../store'

/** Their sport and position: what it needs, what to work on, and workouts built for it when they say yes. */
export default function SportPage() {
  const { profile, setAnswer, customPlan, units } = useStore()
  const [change, setChange] = useState(false)
  const [draft, setDraft] = useState<Draft>(profile.sport ?? {})
  if (!isComplete(profile)) return <Navigate to="/quiz" replace />
  const p = profile, pick = p.sport, x = positionOf(pick)
  const back = <LinkButton to="/plan" size="sm" icon="back">Plan</LinkButton>
  if (!pick || !x || change) {
    const next = pickOf(draft, pick?.on ?? false)
    return (
      <Screen kicker="Your sport" title="What sport do you do?" subtitle="Every position needs something else." action={back}>
        <Card help="sport"><SportFields value={draft} onChange={setDraft} /></Card>
        <Button block size="lg" disabled={!next} onClick={() => { if (next) { setAnswer('sport', next); setChange(false); scrollTo(0, 0) } }}>Show me what I need</Button>
        {change && <Button block variant="ghost" onClick={() => setChange(false)}>Keep what I have</Button>}
      </Screen>
    )
  }
  const text = sportText(pick)!, today = ymd(new Date()), phase = phaseOf(pick, today), told = new Set<string>(phase ? extrasFor(p, phase, { units }).map((x) => x.id) : [])
  return (
    <Screen kicker="Your sport" title={text} subtitle={x.pos.job} action={back}>
      {x.sport.old && (
        <Card tone="hero"><h2 className="font-bold">Pick your own sport now</h2><p className="mt-1 text-sm">Each of these has its own plan and its own positions now. What you have keeps working until you change it.</p>
          <Button size="sm" className="mt-3" onClick={() => { setDraft({}); setChange(true) }}>Pick my sport</Button></Card>
      )}
      <Card help="sport" tone={pick.on ? 'default' : 'hero'}>
        {customPlan ? (
          <p className="text-sm">You use your own plan, so your workouts stay the way you made them. The tips below still help.</p>
        ) : pick.on ? (
          <>
            <div className="flex items-center justify-between gap-2"><h2 className="font-bold">Your workouts are built for this</h2><Badge tone="accent">On</Badge></div>
            <Button size="sm" variant="secondary" className="mt-3" onClick={() => setAnswer('sport', { ...pick, on: false })}>Go back to normal workouts</Button>
          </>
        ) : (
          <>
            <h2 className="text-lg font-bold">Build my workouts for this?</h2>
            <p className="mt-1 text-sm text-muted">Your days and your big lifts stay the same. The smaller exercises after them change.{x.pos.kicks && p.age >= 14 && sportFocus({ ...p, sport: { ...pick, on: true } }) === 'lower' && p.focus !== 'lower' ? ' Leg exercises get an extra set.' : ''}</p>
            <FirstUp p={p} pick={pick} />
            <Button block className="mt-3" onClick={() => setAnswer('sport', { ...pick, on: true })}>Yes, build them for my sport</Button>
            <p className="mt-2 text-sm text-muted">Not sure? Leave it. Nothing changes until you say yes.</p>
          </>
        )}
      </Card>

      <div data-help="season">
        <SectionTitle>Your season</SectionTitle>
        {seasonDue(pick, today) ? <SeasonAsk pick={pick} today={today} /> : (
          <Card>
            <SeasonFields key={`${pick.id}${pick.season}`} value={pick} onChange={(v) => { setAnswer('sport', { ...pick, season: v.season, turn: v.turn }); if (v.season !== pick.season) toast(`${PHASE[phaseOf(v, today)!].label}. Saved.`) }} />
            {phase && <><p className="mt-3 text-sm"><b>{PHASE[phase].label}.</b> {PHASE[phase].aim}</p>
              <p className="mt-2 text-sm text-muted">{customPlan ? 'Your own plan stays the way you made it.' : pick.on ? `${phase === 'in' ? 'Your workouts are shorter: 2 sets, at your normal weight.' : phase === 'off' ? 'Big lifts get one more set when it fits your time and level.' : 'Your workouts are the normal size.'} Your workout days stay the same.` : 'Say yes above, and your workouts follow your season too.'}</p>
              <Why>{WHY[phase].text}</Why></>}
          </Card>
        )}
      </div>
      <LeadCard p={p} onSport />
      {phase && <SeasonExtras p={p} phase={phase} />}
      {pick.id === 'other' && pick.name && !knownAs(pick.name) && <AddSport name={pick.name} />}
      <Card>
        <h2 className="font-bold">See the whole plan</h2><p className="mt-1 text-sm text-muted">Every week from now to your season: workouts, running, food and size.</p>
        <div className="mt-3 flex flex-wrap gap-2"><LinkButton to="/full-plan" variant="primary" size="sm">My full plan</LinkButton><LinkButton to="/results" size="sm">Test results</LinkButton></div>
      </Card>

      <div>
        <SectionTitle>What to work on</SectionTitle>
        <Card className="divide-y divide-line py-1!">
          {needsFor(pick).map((n) => (
            <div key={n.need} className="py-3">
              <div className="flex flex-wrap items-center justify-between gap-2"><h2 className="font-bold">{n.label}</h2>
                <span className="flex items-center gap-2 text-sm text-muted">{NEED_WORD[n.level]}<span aria-hidden className="flex gap-1">{[1, 2, 3].map((i) => <span key={i} className={cx('h-2 w-5 rounded-full', i <= n.level ? 'bg-accent' : 'bg-line')} />)}</span></span></div>
              <p className="mt-1 text-sm text-muted">{told.has(NEED_CARD[n.need] ?? '') ? 'How much and how often is above, under "Next to your lifting".' : n.train}</p>
            </div>
          ))}
        </Card>
        <Why>These are the usual demands of this position. Jumps, sprints and running are extra: fit them around your team training, and skip them when you are sore. If you are new to jumping, start with small jumps and soft landings.{p.age < 14 ? ' At your age, good form and playing different sports matter more than heavy weights.' : ''}</Why>
      </div>

      <div>
        <SectionTitle>Keep these strong</SectionTitle>
        <Card className="divide-y divide-line py-1!">
          {areasFor(pick).map((a) => <div key={a.label} className="py-3"><h2 className="font-bold">{a.label}</h2><p className="mt-1 text-sm text-muted">{a.how}</p></div>)}
        </Card>
        <Why>These areas work hard or get hurt often in this position. In a review of 25 studies, strength training cut sports injuries to less than a third, while stretching alone made no clear difference. Pain that stays is for a doctor or physical therapist.</Why>
      </div>

      <Size p={p} />
      <Button block variant="ghost" onClick={() => { setDraft(pick); setChange(true) }}>Pick another sport or position</Button>
    </Screen>
  )
}

/** A sport we do not have. They ask for it, and it comes in an update for everyone. */
function AddSport({ name }: { name: string }) {
  const { notes, setNotes } = useStore(), text = `Please add this sport: ${name}`, asked = notes.some((n) => n.text === text)
  return (
    <Card>
      <h2 className="font-bold">We do not have {name} yet</h2>
      <p className="mt-1 text-sm text-muted">For now your plan follows what matters most in it. Ask us to add it. Then we look up its run tests, its workouts and where people get hurt, and it comes with an update.</p>
      {asked ? <><p role="status" className="mt-2 text-sm font-semibold">Saved in your notes. Share it, so it reaches us.</p><LinkButton to="/feedback" size="sm" variant="primary" className="mt-3">Share my note</LinkButton></>
        : <Button size="sm" className="mt-3" onClick={() => setNotes((l) => [{ id: newId(), kind: 'sport', text, date: ymd(new Date()) }, ...l])}>Ask for {name}</Button>}
    </Card>
  )
}

const NAMES: Partial<Record<Pattern, string>> = { legCurl: 'Hamstrings', lunge: 'Single-leg work', core: 'Core', calf: 'Calves', glute: 'Glutes', rearDelt: 'Back of the shoulders', traps: 'Upper back (traps)', triceps: 'Triceps', biceps: 'Biceps and grip', vPull: 'Pull-ups and pulldowns' }
/** What moves to the front, with an exercise this person can really do. */
function FirstUp({ p, pick }: { p: Profile; pick: SportPick }) {
  const { gp, loadout } = useGp(p), work = positionOf(pick)?.pos.work ?? []
  const lines = work.flatMap((w) => {
    const can = EXERCISES.filter((e) => e.pattern === w && usable(e, gp) && hasLoad(e, { loadout }))
    const tab = can[0] && tabOf(can[0].id), best = tab ? ranked(tab, gp, loadout).find((e) => can.includes(e)) : undefined
    return best ? [{ w, name: best.name }] : []
  })
  if (!lines.length) return null
  return <ul className="mt-3 space-y-1.5 text-sm">{lines.map((l) => <li key={l.w}><b>{NAMES[l.w] ?? l.w}</b>, for example {l.name}</li>)}</ul>
}

/** What players of this position usually weigh. Under 18 there are no numbers. */
function Size({ p }: { p: Profile }) {
  const units = useStore((s) => s.units), hide = useStore((s) => s.food.hideNumbers)
  const x = positionOf(p.sport), s = sizeUp(p), gains = p.goal === 'hard' || p.goal === 'max' || p.goal === 'lean'
  if (x?.sport.looks) return (
    <Card><h2 className="font-bold">What about my size?</h2><p className="mt-1 text-sm text-muted">Bodies of every size do this, so we show no weight to reach. Nobody has to get smaller for a stunt, a line or a costume. {eatEnough(p)}</p></Card>
  )
  if (p.age < 18) return (
    <Card><h2 className="font-bold">What about my size?</h2><p className="mt-1 text-sm text-muted">You are still growing, and players your age come in every size. So we show no weight to reach. Eat enough, sleep, get stronger and keep playing. Nobody should ask you to lose or gain weight fast for a team.</p></Card>
  )
  if (x?.sport.classes) return (
    <Card><h2 className="font-bold">Your weight class</h2><p className="mt-1 text-sm text-muted">Get strong at a weight you can hold all year. Do not lose weight fast by drying out: it costs strength and can be dangerous. Talk to your coach and a dietitian before you change class.</p></Card>
  )
  if (hide) return null
  if (!s) return <Card><h2 className="font-bold">How big do I need to be?</h2><p className="mt-1 text-sm text-muted">We have no good numbers for this position yet, so we do not guess. Getting stronger and faster matters more than a number on the scale.</p></Card>
  const [lo, hi] = s.common.kg, whole = (kg: number) => fmtWeight(units === 'imperial' ? lbToKg(Math.round(kgToLb(kg))) : Math.round(kg), units)
  return (
    <Card>
      <h2 className="font-bold">How big do players get?</h2>
      <p className="mt-1 text-sm"><b>About {whole(lo)} to {whole(hi)}</b> is common for {s.common.who}. You are {fmtWeight(p.weightKg, units)}.</p>
      <p className="mt-2 text-sm text-muted">{s.short > 0
        ? `That is ${whole(s.short)} to the low end. At a healthy pace that takes ${s.months! < 2 ? 'about a month' : s.months! <= 24 ? `about ${s.months} months` : `about ${Math.round(s.months! / 12)} years`}, and slower is fine.`
        : 'You are already big enough for this position. Now work on strength, speed and skill.'}</p>
      {s.short > 0 && !gains && <LinkButton to="/plans" size="sm" className="mt-3">Look at a plan that gains weight</LinkButton>}
      <Why>These are averages of a small group of players, so many good players are lighter or heavier. It is not a goal. Height matters too, and a stronger player beats a heavier one of the same skill.</Why>
    </Card>
  )
}
