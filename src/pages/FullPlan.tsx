import { useState } from 'react'
import { Navigate } from 'react-router-dom'
import { ExtraList, FoodList } from '../components/SeasonExtras'
import { SeasonAsk } from '../components/SeasonCard'
import ResultSheet from '../components/ResultSheet'
import MealIdeas from '../components/MealIdeas'
import { SeasonFields, SportFields, pickOf, type Draft } from '../components/SportPicker'
import Icon from '../components/Icon'
import { Badge, Button, Card, Chip, LinkButton, Screen, SectionTitle, Why, cx } from '../components/ui'
import { testOf } from '../data/tests'
import { blocksFor, liftText, sizeGoal, weeksOf, weightOn, workWeek, type Block } from '../lib/fullplan'
import { openGoals } from '../lib/goals'
import { GOAL_LABEL, weeklyGainRange } from '../lib/nutrition'
import { bestPlan } from '../lib/plans'
import { behindOf, showResult, standing, testsFor } from '../lib/results'
import { PHASE, WHY, seasonDue } from '../lib/season'
import { isMinor } from '../lib/shakes'
import { sportText } from '../lib/sportplan'
import { shortDate } from '../lib/timeset'
import { toast } from '../lib/toast'
import { NO_TUNING, targetsFor } from '../lib/tuning'
import type { Goal, Profile, Units } from '../lib/types'
import { fmtWeight, kgToLb, lbToKg } from '../lib/units'
import { parseYmd, ymd } from '../lib/week'
import { isComplete, useStore } from '../store'

const whole = (kg: number, u: Units) => fmtWeight(u === 'imperial' ? lbToKg(Math.round(kgToLb(kg))) : Math.round(kg), u)
const day = (d: string) => (parseYmd(d).getFullYear() === new Date().getFullYear() ? shortDate(d) : `${shortDate(d)}, ${d.slice(0, 4)}`)

/** Everything they need for the months ahead, made from their goal, sport, season and results. */
export default function FullPlanPage() {
  const s = useStore(), { profile, fullPlan, setAnswer, setFullPlan, setTuning, tuning, units, food, customPlan } = s
  const [edit, setEdit] = useState(!fullPlan), [see, setSee] = useState(false)
  const [goal, setGoal] = useState<Goal | undefined>(profile.goal), [plays, setPlays] = useState(!!profile.sport), [draft, setDraft] = useState<Draft>(profile.sport ?? {})
  const [undo, setUndo] = useState<{ profile: Partial<Profile>; tuning: typeof tuning; full: typeof fullPlan }>()
  if (!isComplete(profile)) return <Navigate to="/quiz" replace />
  const today = ymd(new Date()), best = bestPlan(profile), sport = plays ? pickOf(draft, true) : null
  const q: Profile = edit ? { ...profile, goal: goal ?? profile.goal, sport: sport ?? null } : profile
  const ready = !plays || (!!sport && !!sport.season), hide = isMinor(q) || !!food.hideNumbers
  const back = <LinkButton to="/plan" size="sm" icon="back">Plan</LinkButton>
  const top = () => scrollTo(0, 0)

  if (edit && !see) return (
    <Screen kicker="Your plan" title="Make my full plan" subtitle="Your workouts, running, food and size for the months ahead." action={back}>
      <Card help="fullplan">
        <h2 className="text-lg font-bold">What do you want?</h2>
        <div role="group" aria-label="Goal" className="mt-3 flex flex-wrap gap-2">{openGoals(profile).map((g) => <Chip key={g} on={goal === g} onClick={() => setGoal(g)}>{GOAL_LABEL[g]}{g === best.goal ? ' (our pick)' : ''}</Chip>)}</div>
        <p className="mt-3 text-sm text-muted">Our pick for you: {GOAL_LABEL[best.goal].toLowerCase()}. {best.why}</p>
      </Card>
      <Card>
        <h2 className="text-lg font-bold">Is it for a sport?</h2>
        <div role="group" aria-label="Is it for a sport?" className="mt-3 flex flex-wrap gap-2"><Chip on={plays} onClick={() => setPlays(true)}>Yes</Chip><Chip on={!plays} onClick={() => setPlays(false)}>No sport</Chip></div>
        {plays && <div className="rise mt-5 space-y-5"><SportFields value={draft} onChange={setDraft} />{sport && <SeasonFields key={sport.id} value={draft} onChange={(v) => setDraft({ ...draft, ...v })} />}</div>}
      </Card>
      {plays && sport && <TestsCard p={q} />}
      <Button block size="lg" disabled={!goal || !ready} onClick={() => { setSee(true); top() }}>Make my plan</Button>
      {!ready && <p className="text-center text-sm text-muted">{sport ? 'Tell us if you are in season first.' : 'Pick your sport and position first.'}</p>}
      {fullPlan && <Button block variant="ghost" onClick={() => { setEdit(false); top() }}>Keep my plan</Button>}
    </Screen>
  )

  const use = () => {
    setUndo({ profile: { goal: profile.goal, sport: profile.sport ?? null }, tuning, full: fullPlan })
    if (q.goal !== profile.goal) setAnswer('goal', q.goal)
    setAnswer('sport', q.sport ?? null)
    setFullPlan({ since: today, kg: profile.weightKg })
    setEdit(false); setSee(false); toast('This is your plan now'); top()
  }
  const blocks = blocksFor(q.sport, today), t = targetsFor(q, q.goal === profile.goal ? tuning : NO_TUNING, today), size = hide ? undefined : sizeGoal(q), gain = weeklyGainRange(q.weightKg), text = sportText(q.sport)
  return (
    <Screen kicker={edit ? 'This would be your plan' : 'Your full plan'} title={text ? `${GOAL_LABEL[q.goal]}, for ${text.charAt(0).toLowerCase()}${text.slice(1)}` : GOAL_LABEL[q.goal]} subtitle={!edit && fullPlan ? `Since ${day(fullPlan.since)}${hide ? '' : `, when you weighed ${fmtWeight(fullPlan.kg, units)}`}` : undefined} action={back}>
      {edit && <Card tone="hero"><p className="text-sm">Look it over. Nothing changes until you say yes, and your workout days stay the same.</p><div className="mt-3 flex flex-wrap gap-2"><Button onClick={use}>Use this plan</Button><Button variant="secondary" onClick={() => { setSee(false); top() }}>Change something</Button></div></Card>}
      {!edit && undo && <Card tone="hero"><p role="status" className="font-bold">Your workouts and food follow this now.</p><div className="mt-3 flex flex-wrap gap-2"><LinkButton to="/plan" size="sm" variant="primary">See today</LinkButton><Button size="sm" variant="ghost" icon="undo" onClick={() => { setTuning(undo.tuning, undo.profile); setFullPlan(undo.full); setUndo(undefined); setGoal(undo.profile.goal); setPlays(!!undo.profile.sport); setDraft(undo.profile.sport ?? {}); setEdit(!undo.full); top() }}>Undo</Button></div></Card>}
      {!edit && q.sport && seasonDue(q.sport, today) && <SeasonAsk pick={q.sport} today={today} />}
      {!edit && q.sport && !q.sport.season && <Card tone="hero"><p className="text-sm">Tell us if you are in season, and this plan fits it.</p><Button size="sm" className="mt-3" onClick={() => { setDraft(q.sport ?? {}); setPlays(true); setEdit(true); top() }}>Tell us</Button></Card>}

      <div className="space-y-3">
        <SectionTitle>The weeks ahead</SectionTitle>
        {blocks.map((b, i) => <BlockCard key={`${b.phase}${b.from}`} b={b} first={i === 0} p={q} today={today} hide={hide} custom={!!customPlan} />)}
      </div>

      <div>
        <SectionTitle>What to eat</SectionTitle>
        <Card>
          {hide
            ? <p className="text-sm">Eat a little more than you do now: 3 real meals and 2 or 3 snacks, with protein each time. Your list for today is on the Plan tab.</p>
            : <p className="text-sm"><b>{t.kcal.toLocaleString()} kcal and {t.protein} g of protein a day.</b> <span className="text-muted">On a day your sport wore you out, tap "I'm spent today" and you get more.</span></p>}
          <div className="mt-3 flex flex-wrap gap-2"><LinkButton to="/eat" size="sm">My food for today</LinkButton><LinkButton to="/shake" size="sm">My shake</LinkButton></div>
        </Card>
      </div>
      <MealIdeas p={q} hide={hide} />

      <div>
        <SectionTitle>How big should I get?</SectionTitle>
        <Card>
          {isMinor(q) ? <>
            <p className="text-sm">Grow slowly and steadily. Players your age come in every size, so we show no weight to reach.</p>
            <p className="mt-2 text-sm text-muted">Want to know what fits your age and height? Ask your doctor to look at your growth chart with you. That tells you more than any app can. Nobody should ask you to gain or lose weight fast for a team.</p>
          </> : size ? <>
            <p className="text-sm"><b>{whole(size.range[0], units)} to {whole(size.range[1], units)}</b> {size.from === 'position' ? `is common for ${size.who} in your position.` : 'is the healthy range for your height.'} You are {fmtWeight(q.weightKg, units)}.</p>
            <p className="mt-2 text-sm text-muted">{size.short > 0 ? `That is ${whole(size.short, units)} to the low end, about ${size.months === 1 ? 'a month' : `${size.months} months`} at a healthy pace.` : size.from === 'position' ? 'You are big enough. Now get stronger and faster.' : 'People who lift are often a little above it, because muscle is heavy.'}{q.goal !== 'cut' && q.goal !== 'same' ? ` Gain ${fmtWeight(gain.min, units)} to ${fmtWeight(gain.max, units)} a week. Faster is mostly fat.` : ''}</p>
          </> : <p className="text-sm">You hide numbers, so we show none here. Getting stronger is a great sign on its own.</p>}
          <Why>{isMinor(q) ? 'The American Academy of Pediatrics says young athletes who want to gain weight should do it slowly and talk to their doctor. Before and early in puberty extra food becomes fat more easily than muscle.' : 'We aim for 0.25 to 0.5% of your body weight a week. Averages of players come from small groups, so many good players are lighter or heavier.'}</Why>
        </Card>
      </div>

      {q.sport && !edit && <TestsCard p={q} />}
      {edit ? <Button block size="lg" onClick={use}>Use this plan</Button> : <Button block variant="ghost" onClick={() => { setGoal(profile.goal); setPlays(!!profile.sport); setDraft(profile.sport ?? {}); setSee(false); setEdit(true); top() }}>Change my full plan</Button>}
      {edit && <p className="text-center text-sm text-muted">Your Sunday check-in keeps adjusting it as you go.</p>}
    </Screen>
  )
}

/** One part of the year: when, the workouts of a normal week, what to do next to it, and food. */
function BlockCard({ b, first, p, today, hide, custom }: { b: Block; first: boolean; p: Profile; today: string; hide: boolean; custom: boolean }) {
  const s = useStore(), { units } = s, [open, setOpen] = useState(first)
  const info = b.phase ? PHASE[b.phase] : undefined, n = weeksOf(b), at = hide ? undefined : weightOn(p, today, b.to)
  const week = open && !custom ? workWeek(p, { ...s, rotate: s.prefs.rotate !== false }, b.phase, today) : []
  return (
    <Card tone={first ? 'hero' : 'default'}>
      <button className="flex min-h-11 w-full items-start gap-3 text-left" aria-expanded={open} onClick={() => setOpen(!open)}>
        <span className="min-w-0 flex-1"><span className="flex flex-wrap items-center gap-2"><span className="text-lg font-bold">{info?.label ?? 'The next 12 weeks'}</span>{first && <Badge tone="accent">Now</Badge>}</span>
          <span className="block text-sm text-muted">{b.open && b.phase === 'in' && first ? 'Until your season ends' : b.open && !first ? `From ${day(b.from)}` : `${n} ${n === 1 ? 'week' : 'weeks'}, until ${day(b.to)}`}{info ? `. ${info.short}` : ''}</span></span>
        <Icon name={open ? 'up' : 'down'} size={20} className="mt-1 shrink-0 text-muted" />
      </button>
      {open && (
        <div className="rise mt-3 space-y-4">
          <p className="text-sm">{info?.aim ?? 'Lift, eat and sleep on repeat. Reps go up first, then the weight, and every 5th week is lighter.'}</p>
          <div>
            <h3 className="font-bold">Your workouts, every week</h3>
            {custom ? <p className="mt-1 text-sm text-muted">You use your own plan, so your workouts stay the way you made them.</p> : (
              <ul className="mt-1 divide-y divide-line">{week.map((d) => (
                <li key={d.name}><details><summary className="flex min-h-11 cursor-pointer items-center justify-between gap-3 py-1"><span><b>{d.name}</b> {d.title}</span><span className="text-sm text-muted">{d.list.length} exercises</span></summary>
                  <ul className={cx('space-y-1 pb-3 text-sm text-muted')}>{d.list.map((x) => <li key={x.exId}>{liftText(x)}</li>)}</ul></details></li>
              ))}</ul>
            )}
            {b.phase === 'in' && !custom && <p className="mt-1 text-sm text-muted">Two sets, at the same weight as before the season. Stop with 2 reps left.</p>}
          </div>
          {b.phase && <><div><h3 className="font-bold">Running, sprints and rest</h3><ExtraList p={p} phase={b.phase} /></div>
            <div><h3 className="mb-2 font-bold">How to eat</h3><FoodList p={p} phase={b.phase} /></div></>}
          {at && <p className="rounded-2xl bg-surface2 p-3 text-sm">{p.goal === 'same' ? <>Your weight stays about <b>{whole(p.weightKg, units)}</b>, and your lifts go up.</> : <>By {day(b.to)} you would weigh about <b>{whole(at[0], units)} to {whole(at[1], units)}</b>.</>}</p>}
          {b.phase && <Why>{WHY[b.phase].text}</Why>}
        </div>
      )}
    </Card>
  )
}

function TestsCard({ p }: { p: Profile }) {
  const { results, units } = useStore(), [open, setOpen] = useState(false), have = testsFor(p.sport, results).flatMap((id) => { const x = standing(id, results[id]); return x ? [`${testOf(id).label} ${showResult(testOf(id), x.last.v, units)}`] : [] })
  return (
    <Card>
      <h2 className="font-bold">Your test results</h2>
      <p className="mt-1 text-sm text-muted">{have.length ? `${have.join(', ')}. ${behindOf(p, results).size ? 'Your running has extra work for what you can still win.' : 'You are on your way.'}` : 'Know your 40-yard time or your jump? Add it, and we adjust your running and show how you improve.'}</p>
      <div className="mt-3 flex flex-wrap gap-2"><Button size="sm" variant="secondary" onClick={() => setOpen(true)}>Add my results</Button>{have.length > 0 && <LinkButton to="/results" size="sm">See them all</LinkButton>}</div>
      {open && <ResultSheet sport={p.sport} onClose={() => setOpen(false)} />}
    </Card>
  )
}
