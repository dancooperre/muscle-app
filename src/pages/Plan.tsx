import NotMedical from '../components/NotMedical'
import { isDouble } from '../lib/another'
import WelcomeBack from '../components/WelcomeBack'
import BirthdayCard from '../components/BirthdayCard'
import { TodayBanner } from '../components/DayBanner'
import HolidayCard from '../components/HolidayCard'
import RestAsk from '../components/RestAsk'
import GymButton from '../components/GymButton'
import { GoalsCard, GoalsList, useGoals } from '../components/Goals'
import { boostOn } from '../lib/goalhelp'
import { goalName } from '../lib/mygoals'
import SeasonCard from '../components/SeasonCard'
import WorkPicture from '../components/WorkPicture'
import { useEffect, useMemo, useState, type ReactNode } from 'react'
import { shownParts, type PartId } from '../lib/look'
import { Navigate } from 'react-router-dom'
import { isComplete, useStore } from '../store'
import { weekArgs } from '../lib/weekargs'
import { cardioGear } from '../lib/equipment'
import { AllergyAsk, EatsAsk } from '../components/Allergy'
import TonightCard from '../components/TonightCard'
import { HeartAsk, useHeartAsk } from '../components/Heart'
import DayCheckCard from '../components/DayCheckCard'
import { asksFirst } from '../lib/daycheck'
import SpentButton from '../components/SpentButton'
import { listOf } from '../lib/ownday'
import OwnDayButton from '../components/OwnDayButton'
import { summary, type DDay } from '../lib/plandraft'
import { dayTitle } from '../lib/plan'
import { GENTLE_WEEKS, GOAL_LABEL, carbTarget, deficitFor, isHeavyBeginner, maintenanceKcal, proteinPerKg, proteinTarget, surplusFor, weeklyGainRange, weeklyLossRange } from '../lib/nutrition'
import { targetsFor } from '../lib/tuning'
import { cardioSession } from '../lib/cardio'
import { LEVEL_INFO, activityNames, effectiveTrainingDays, fitNotes } from '../lib/plan'
import { addDays, logsInWeek, parseYmd, planWeek, weekKey, weekdayIndex, weeklyKcalAdjust, ymd, type DayPlan } from '../lib/week'
import { isDeloadWeek, programWeek } from '../lib/program'
import { fmtWeight } from '../lib/units'
import { greet } from '../lib/name'
import { googleClientId } from '../lib/google'
import WeekFile from '../components/WeekFile'
import { HomeAsk } from '../components/HomeScreen'
import { isStarted } from '../lib/session'
import { extraFor } from '../lib/fuel'
import { inWords } from '../lib/plain'
import { isMinor } from '../lib/shakes'
import { sportText } from '../lib/sportplan'
import { trainedDays } from '../lib/history'
import Tracker, { MaxDue } from '../components/Tracker'
import StreakRow from '../components/Streak'
import { createPortal } from 'react-dom'
import { Sheet } from '../components/food'
import { AddButton, Fold, Inbox } from '../components/Simple'
import { STEP } from '../lib/simple'
import DayLine from '../components/DayLine'
import GameCard from '../components/GameCard'
import VestCard from '../components/VestCard'
import CatchUp from '../components/CatchUp'
import TickList from '../components/TickList'
import TodayList from '../components/TodayList'
import WorkoutTime from '../components/WorkoutTime'
import { Badge, Button, Card, LinkButton, Screen, SectionTitle, Segmented, Stat, Why, WhyPanel, cx } from '../components/ui'
import Icon from '../components/Icon'
import WeekStrip from '../components/WeekStrip'
import ActivityLogCard from '../components/ActivityLogCard'
import ReminderBanner from '../components/ReminderBanner'
import { shortDate } from '../lib/timeset'
import { TimeBanner } from '../components/TimeBanner'

const factorText = (d: number) => (d <= 3 ? '1.45' : d === 4 ? '1.55' : '1.65')
const ownSummary = (d: DDay | undefined) => { if (!d) return 'Your own plan'; const s = summary(d); return `${s.exercises} ${s.exercises === 1 ? 'exercise' : 'exercises'}, ${s.sets} sets${s.timed ? `, ${s.timed} timed` : ''}` }
const setsText = (d: DayPlan) => Object.entries(d.sets).map(([r, n]) => `${r} ${n} sets`).join(' · ')

export default function Plan() {
  const profile = useStore((s) => s.profile)
  const units = useStore((s) => s.units)
  const logs = useStore((s) => s.logs)
  const weeks = useStore((s) => s.weeks)
  const store = useStore(), { list: goals } = useGoals()
  const programStart = useStore((s) => s.programStart)
  const customPlan = useStore((s) => s.customPlan)
  const ensureStart = useStore((s) => s.ensureStart)
  const [which, setWhich] = useState<'this' | 'next'>('this')
  const [sel, setSel] = useState<number | undefined>()
  const [info, setInfo] = useState<'kcal' | 'protein' | undefined>()
  const [notesOpen, setNotesOpen] = useState(false)
  const [dayOpen, setDayOpen] = useState(false) // the simple layout: behind the rings
  const today = useMemo(() => new Date(), [])
  useEffect(() => { ensureStart(weekKey(today)) }, [ensureStart, today])
  const heartAsk = useHeartAsk()
  if (!isComplete(profile)) return <Navigate to="/quiz" replace />
  const p = profile

  const effDays = effectiveTrainingDays(p)
  const maint = maintenanceKcal(p.sex, p.weightKg, p.heightCm, p.age, effDays)
  const tuned = targetsFor(p, store.tuning, ymd(today)), kcal = tuned.kcal
  const cut = p.goal === 'cut'
  const max = p.goal === 'max', same = p.goal === 'same'
  const surplus = surplusFor(p.goal, p.age)
  const protein = proteinTarget(p.weightKg, p.goal, p.age)
  const gain = weeklyGainRange(p.weightKg)
  const loss = weeklyLossRange(p.weightKg)
  const deficit = cut ? deficitFor({ sex: p.sex, kg: p.weightKg, cm: p.heightCm, age: p.age, days: effDays }) : 0
  const heavy = cut && isHeavyBeginner(p)
  const lvl = LEVEL_INFO[p.level]
  const focus = p.focus ?? 'both'
  const mine = p.activeNow ? activityNames(p.activities, p.activityOther) : ''

  const thisKey = weekKey(today)
  const nextKey = weekKey(addDays(today, 7))
  const key = which === 'this' ? thisKey : nextKey
  const prevKey = weekKey(addDays(new Date(key + 'T00:00:00'), -7))
  const override = weeks[key]
  const lastWeek = weeklyKcalAdjust(logsInWeek(logs, prevKey))
  const adj = override ? override.kcalAdjust : lastWeek.kcal
  const weekNo = programWeek(programStart ?? thisKey, key)
  const deload = isDeloadWeek(weekNo)
  const wk = planWeek({ ...weekArgs(store, key), profile: p, baseKcal: kcal, baseProtein: protein.grams, kcalAdjust: adj, deload, weekNo })
  const { split, days, notes } = wk
  const fit = fitNotes(p)
  const todayPlan = which === 'this' ? days[weekdayIndex(today)] : undefined
  const isSunday = today.getDay() === 0
  // someone who joined in the middle of a week plans the days that are left
  const newHere = !!store.planner.since && weekKey(parseYmd(store.planner.since)) === thisKey && weekdayIndex(today) > 0 && !isSunday && !weeks[thisKey]?.acceptedAt && !store.planner.asked.firstweek
  const needsCheckin = isSunday && !weeks[nextKey]?.acceptedAt
  const methods = p.remindMethods ?? []
  const wantsFile = methods.includes('calendar') || methods.includes('other') || (p.calendar === 'google' && !!googleClientId())

  const shown = days[sel ?? (todayPlan ? weekdayIndex(today) : 0)]
  const dateLine = today.toLocaleDateString(undefined, { weekday: 'long', month: 'long', day: 'numeric' })
  const todayKey = ymd(today), extra = todayPlan && !isMinor(p) ? extraFor(store.food, todayKey) : 0
  const dayKcal = (todayPlan ?? days[0]).kcal + extra
  const dayProtein = (todayPlan ?? days[0]).protein ?? protein.grams
  // under 18, or with numbers hidden: words only, the same as on Eat, Plans and the Sunday check-in
  const quiet = isMinor(p) || !!store.food.hideNumbers
  const restDay = !!todayPlan && todayPlan.focus === 'Rest'
  const sportDay = !!todayPlan?.busy
  const gentle = heavy && weekNo <= GENTLE_WEEKS
  const cardioOf = (d: DayPlan) => (d.cardio ? cardioSession(d.cardio, { gentle: heavy, week: weekNo, gear: cardioGear(p) }) : undefined)
  const todayCardio = todayPlan ? cardioOf(todayPlan) : undefined

  const did = trainedDays(store)
  const parts: Record<PartId, ReactNode> = {
    day: which === 'this' && <DayLine p={p} />,
    tracker: (<>
      {which === 'this' && <Tracker p={p} days={days} />}
    </>),
    today: (<>
      {which === 'this' && todayPlan && (
        <Card help="today" tone={restDay ? 'default' : 'hero'}>
          {STEP.plan && !restDay && <WorkPicture p={p} day={todayPlan} />}
          <p className="text-xs font-semibold uppercase tracking-widest text-muted">Today</p>
          {restDay ? (
            <>
              <h2 className="mt-1 text-2xl font-extrabold">{todayCardio ? `${todayCardio.title}, ${todayCardio.mins} min` : sportDay ? 'Sport day' : todayPlan.holiday ? 'Off day' : 'Rest day'}</h2>
              <p className="mt-1 text-sm text-muted">{todayCardio ? `${todayCardio.options.join(', ')}. ${todayCardio.how}` : sportDay ? `Enjoy your ${mine || 'activity'}. Eat well around it.` : `Muscle grows while you recover. ${quiet ? 'Eat all your meals today too.' : 'Hit your calories and protein.'}`}</p>
              {!todayCardio && !sportDay && !todayPlan.holiday && !did.has(todayKey) && <RestAsk p={p} date={todayKey} next={days.find((d) => d.date > todayKey && d.focus !== 'Rest' && !isStarted(store.sessions[d.date]))?.date} />}
              {(todayCardio || sportDay) && !todayPlan.holiday && <GymButton p={p} date={todayKey} rest />}
              <LinkButton to="/recovery" block icon="moon" className="mt-3">Recovery and stretching</LinkButton>
              {cut && todayPlan.steps && <p className="mt-2 text-sm font-semibold">Step goal: {todayPlan.steps.toLocaleString()} steps</p>}
            </>
          ) : (
            <>
              <h2 className="mt-1 text-2xl font-extrabold">{todayPlan.label ?? `${todayPlan.focus} workout`}{todayPlan.light ? ' (light)' : ''}</h2>
              <p className="mt-1 flex flex-wrap gap-1.5 text-sm text-muted">{todayPlan.custom ? <Badge tone="accent">{ownSummary(listOf(customPlan, store.myWorkouts, todayPlan.custom))}</Badge> : Object.entries(todayPlan.sets).map(([r, n]) => <Badge key={r} tone="accent">{r} · {n} sets</Badge>)}{deload && <Badge>deload</Badge>}{todayPlan.busy && <Badge>+ sport</Badge>}</p>
              {cut && todayPlan.steps && <p className="mt-2 text-sm text-muted">Step goal: <b className="text-text">{todayPlan.steps.toLocaleString()} steps</b></p>}
              <GymButton p={p} date={todayKey} />
            </>
          )}
          {!did.has(todayKey) && !isStarted(store.sessions[todayKey]) && <OwnDayButton date={todayKey} className="mt-2" />}
        </Card>
      )}
    </>),
    targets: quiet ? (
      <Card>
        <h2 className="font-bold">Eating today</h2>
        <p className="mt-1 text-sm text-muted">{cut ? 'Your meals are planned a little smaller, with plenty of protein. Do not skip any.' : same ? 'Eat until you are full, with protein at every meal.' : 'Eat every meal and 2 or 3 snacks, with protein each time. That is what makes you grow.'}{todayPlan?.spent ? ' You worked hard today, so have an extra snack.' : ''}</p>
        <LinkButton to="/eat" size="sm" className="mt-3">See today&apos;s meals</LinkButton>
      </Card>
    ) : (<>
      <div>
        <div className="flex gap-3">
          <Stat label={todayPlan ? 'Calories today' : 'Calories'} value={dayKcal.toLocaleString()} unit="kcal" badge={adj ? `+${adj}` : undefined} onInfo={() => setInfo(info === 'kcal' ? undefined : 'kcal')} infoOpen={info === 'kcal'} />
          <Stat label={todayPlan ? 'Protein today' : 'Protein'} value={dayProtein} unit="g" onInfo={() => setInfo(info === 'protein' ? undefined : 'protein')} infoOpen={info === 'protein'} />
        </div>
        {max && <p className="mt-2 rounded-2xl border border-line bg-surface px-4 py-3 text-sm"><span className="font-bold">About {carbTarget(dayKcal, dayProtein)} g of carbs</span> <span className="text-muted">{p.age < 18 ? 'from rice, pasta, oats, potatoes, bread and fruit.' : 'a day, from rice, pasta, oats, potatoes, bread and fruit. Eat most of them before and after you train.'}</span></p>}
        {info === 'kcal' && (
          <div className="mt-2"><WhyPanel>
            Your body burns about {maint.toLocaleString()} kcal a day (Mifflin-St Jeor formula × {factorText(effDays)} for {effDays} active days a week).
            {cut
              ? ` We take off a modest ${deficit} kcal (never a crash diet) so you lose about ${fmtWeight(loss.min, units)} to ${fmtWeight(loss.max, units)} a week while you keep your muscle.`
              : same ? ' You eat about that much, so your weight stays the same while you build muscle.'
              : ` We add ${surplus} kcal for "${GOAL_LABEL[p.goal]}" so you gain about ${fmtWeight(gain.min, units)} to ${fmtWeight(gain.max, units)} a week.`}
            {tuned.atMaint ? ` You are eating at maintenance until ${shortDate(store.tuning.maintUntil!)}, then your plan goes on.` : tuned.kcal !== tuned.base ? ` Your weekly weight checks ${tuned.kcal > tuned.base ? 'added' : 'took off'} ${Math.abs(tuned.kcal - tuned.base)} kcal.` : ''}
            {adj ? ` Plus ${adj} kcal this week: ${lastWeek.why}` : ''}
            {extra ? ` Plus ${extra} kcal to make up for a low day.` : ''}
            {todayPlan?.spent ? ' Plus a little extra today because you felt Spent.' : ''}
          </WhyPanel></div>
        )}
        {info === 'protein' && (
          <div className="mt-2"><WhyPanel>
            {proteinPerKg(p.goal, p.age)} g per kg of body weight ({fmtWeight(p.weightKg, units)}). Anything from {protein.min} to {protein.max} g works. Hitting it matters more than the exact number.
            {cut ? ' Protein is higher while you eat less, because it helps you keep muscle.' : same ? ' It is higher on this plan, because protein does the building when there are no extra calories.' : max ? ' Max bulk aims high in that range, so the extra food has plenty to build with.' : ''}
            {todayPlan?.spent ? ' We add 10 g on a Spent day to help recovery.' : ''}
          </WhyPanel></div>
        )}
      </div>
    </>),
    list: (<>
      {todayPlan && <TodayList p={p} day={todayPlan} />}
      {todayPlan && !restDay && !todayPlan.doneBy && !isStarted(store.sessions[todayKey]) && <WorkoutTime p={p} date={todayKey} />}
    </>),
    log: (<>
      <AllergyAsk p={p} />
      <EatsAsk p={p} />
      {todayPlan && !store.sessions[todayPlan.date]?.finishedAt && <DayCheckCard workout={!restDay && !todayPlan.doneBy} />}

      {todayPlan && <div data-help="spent"><SpentButton /></div>}

      {which === 'this' && <div data-help="activity"><ActivityLogCard /></div>}
    </>),
    goal: (<>
      <Card>
        <div className="flex items-start gap-3">
          <Icon name="target" size={22} className="mt-0.5 text-accent" />
          <div className="flex-1">
            <p className="text-xs font-semibold uppercase tracking-widest text-muted">Your goal</p>
            <h2 className="font-bold">{GOAL_LABEL[p.goal]}</h2>
            <p className="mt-1 text-sm text-muted">
              {quiet ? (cut ? 'Lose fat slowly while you lift to keep your muscle.' : same ? 'Build muscle and keep your weight about the same.' : 'Get stronger and grow at a steady pace. Your lifts show how it goes.') : cut
                ? `Lose about ${fmtWeight(loss.min, units)} to ${fmtWeight(loss.max, units)} a week while you lift to keep your muscle.`
                : same ? 'Build muscle and keep your weight about the same. Your waist and your lifts show if it works.'
                : max ? `Gain a lot of weight and a lot of muscle: about ${fmtWeight(gain.max, units)} a week, with plenty of protein and carbs.`
                : `Gain about ${fmtWeight(gain.min, units)} to ${fmtWeight(gain.max, units)} a week.`}
            </p>
            <Why>
              {quiet ? `${cut ? 'Eating a little less than you burn works, eating a lot less does not.' : 'Food, sleep and lifting build muscle together, so none of them can be skipped. Slow and steady gives the most muscle.'}${p.age < 18 ? ' Get it from real food first, and show this plan to a parent and your doctor.' : ''}` : cut
                ? `Fat loss works when you eat a little less than you burn, not a lot less. We use a modest deficit of ${deficit} kcal, high protein (${protein.min} to ${protein.max} g), 3 to 4 lifting days built on big compound lifts, 2 to 3 easy cardio sessions and a daily step goal (about ${(todayPlan?.steps ?? days[0].steps ?? 7000).toLocaleString()} steps now, rising by 1,000 every 2 weeks, up to 10,000). Every 2 weeks we check your weekly average weight and nudge calories by 150 kcal if you are losing slower than 0.5% or faster than 1% of your body weight a week.`
                : same ? `You eat what you burn, get plenty of protein (${protein.min} to ${protein.max} g) and lift 3 to 4 days a week. It works best if you are new to lifting, coming back after a break, or carry some extra fat. It is slower than eating more, so give it 8 to 12 weeks. If your weekly average weight moves more than 0.25% a week for 2 weeks, we offer 150 kcal more or less.`
                : max ? `This is the biggest plan we offer${p.age < 18 ? ' for your age' : ''}: ${surplus} kcal a day over what you burn. More than that mostly adds fat, not muscle. Carbs fuel your heavy sets and protein builds the muscle. If you gain faster than 0.5% of your body weight a week, switch to "${GOAL_LABEL.lean}".${p.age < 18 ? ' Get it from real food first, with no creatine or caffeine, and show this plan to a parent and your doctor.' : ''}`
                : `You gain best with a steady surplus of ${surplus} kcal a day and enough protein. Aim for 0.25 to 0.5% of your body weight a week.`}
            </Why>
            <LinkButton to="/plans" size="sm" className="mt-1">Look at other plans</LinkButton>
            {gentle && <Why>You are starting with joint-friendly moves: incline push-ups, goblet squats, machines, and walking, cycling or swimming for cardio. Build up from week {GENTLE_WEEKS + 1}: heavier barbell lifts and lunges join your plan then, once your joints and technique have settled in (you are in week {weekNo}).</Why>}
          </div>
        </div>
      </Card>
      <GoalsList />
    </>),
    week: (<>
      <Card help="strip">
        <Segmented label="Week" value={which} onChange={(w) => { setWhich(w); setSel(undefined) }} options={[{ v: 'this', label: 'This week' }, { v: 'next', label: 'Next week' }]} />
        <div className="mt-4"><WeekStrip days={days} selected={shown?.date} today={ymd(today)} done={(d) => did.has(d.date)} extra={(d) => !!boostOn(store.planner, goals, d.date)} onPick={(d) => setSel(d.day)} /></div>
        {shown && (
          <div className="rise mt-3 rounded-2xl bg-surface2 p-3" aria-live="polite">
            <p className="flex items-baseline justify-between"><span className="font-bold">{shown.name}</span><span className={cx('font-semibold', shown.focus === 'Rest' && !shown.cardio ? 'text-muted' : 'text-accent')}>{shown.focus === 'Rest' && shown.cardio ? 'Cardio' : dayTitle(shown)}{shown.light ? ' (light)' : ''}</span></p>
            <p className="mt-1 text-sm text-muted">
              {shown.focus !== 'Rest' ? `${shown.custom ? ownSummary(listOf(customPlan, store.myWorkouts, shown.custom)) : setsText(shown)}${shown.shrunk ? ' · shrunk' : ''}. ` : ''}
              {cardioOf(shown) ? `${cardioOf(shown)!.title}, ${cardioOf(shown)!.mins} min: ${cardioOf(shown)!.options.join(', ')}. ` : ''}
              {cut && shown.steps ? `${shown.steps.toLocaleString()} steps. ` : ''}
              {shown.focus !== 'Rest' && isDouble(store.planner, p, shown.date) ? 'Plus a second workout for other muscles. ' : ''}
              {boostOn(store.planner, goals, shown.date) ? `Plus an extra for your goal: ${goalName(boostOn(store.planner, goals, shown.date)!, units)}. ` : ''}
              {shown.busy ? `Plus your ${mine || 'activity'}. ` : ''}
              {shown.movedFrom !== undefined ? `Moved from ${days[shown.movedFrom].name}. ` : ''}
              {shown.movedTo !== undefined ? `Moved to ${days[shown.movedTo].name}. ` : ''}
              {quiet ? (shown.spent ? 'Spent day: have an extra snack.' : '') : `${shown.spent ? 'Spent day: +200 kcal and +10 g protein. ' : ''}${shown.kcal.toLocaleString()} kcal · ${shown.protein} g protein.`}
            </p>
          </div>
        )}
        <Why>
          {split.why} Your level is <b>{lvl.label}</b>: {lvl.note} Big lifts use 6 to 10 reps, other lifts 8 to 12, 3 sets each.
          Every 5th week is a lighter deload (week 5, 10, 15 and so on).
          {focus !== 'both' && ` You chose to focus on your ${focus} body, so those exercises get 4 sets instead of 3.`}
          {override?.rest ? ' Your days come from your check-in.' : ''}
        </Why>
        <LinkButton to="/calendar" block icon="calendar" className="mt-3">My calendar</LinkButton>
        {wantsFile && (
          <WeekFile p={p} days={days.filter((d) => d.date >= todayKey)} />
        )}
      </Card>
      {(notes.length > 0 || fit.length > 0) && (
        <Card>
          <button onClick={() => setNotesOpen(!notesOpen)} aria-expanded={notesOpen} className="flex min-h-11 w-full items-center justify-between text-left">
            <span className="font-bold">Plan notes <Badge>{notes.length + fit.length}</Badge></span>
            <Icon name={notesOpen ? 'up' : 'down'} size={18} className="text-muted" />
          </button>
          {notesOpen && (
            <div className="rise">
              {notes.length > 0 && <><SectionTitle>What changed this week</SectionTitle><ul className="space-y-2 text-sm text-muted">{notes.map((n) => <li key={n}>{quiet ? inWords(n) : n}</li>)}</ul></>}
              {fit.length > 0 && <><div className="mt-3"><SectionTitle>Fitting around what you do</SectionTitle></div><ul className="space-y-2 text-sm text-muted">{fit.map((n) => <li key={n}>{n}</li>)}</ul>
                <Why>You told us you already do {mine}. Your workouts keep their regular days unless you tap Spent or change the days you are available.</Why></>}
            </div>
          )}
        </Card>
      )}
    </>),
    mine: (<>
      <LinkButton to="/full-plan" variant="secondary" block icon="target">{store.fullPlan ? 'My full plan' : 'Make my full plan'}</LinkButton>
      <LinkButton to="/plans" variant="secondary" block icon="list">See all plans</LinkButton>
      <LinkButton to="/sport" variant="secondary" block icon="trophy">{sportText(p.sport) ? `Training for ${sportText(p.sport)}` : 'Train for a sport'}</LinkButton>
      <LinkButton to="/mine" variant="secondary" block icon="edit">{customPlan ? 'Your own plan: edit or change' : 'Build my own plan or import one'}</LinkButton>
    </>),
  }

  const checkin = needsCheckin && (
        <Card tone={isSunday ? 'hero' : 'default'}>
          <div className="flex items-start gap-3">
            <Icon name="calendar" size={22} className="mt-0.5 text-accent" />
            <div className="flex-1">
              <h2 className="font-bold">{isSunday ? 'Sunday check-in' : 'Plan next week'}</h2>
              <p className="mt-1 text-sm text-muted">Weigh in, see how your week went, and pick the days you are available next week.</p>
              <LinkButton to="/checkin" variant={isSunday ? 'primary' : 'secondary'} size="sm" className="mt-3">Start the check-in</LinkButton>
            </div>
          </div>
        </Card>
      )
  const joined = newHere && (
        <Card tone="hero">
          <h2 className="font-bold">Set up the rest of this week</h2>
          <p className="mt-1 text-sm text-muted">Tell us which days you are available until Sunday, and your workouts go there.</p>
          <div className="mt-3 flex gap-2"><LinkButton to="/checkin?week=this" variant="primary" size="sm">Pick my days</LinkButton><Button size="sm" variant="ghost" onClick={() => store.setPlanner((x) => ({ asked: { ...x.asked, firstweek: todayKey } }))}>It is fine as it is</Button></div>
        </Card>
      )
  const gear = !p.gear && (
        <Card tone="hero">
          <h2 className="font-bold">Tell us what else you have</h2>
          <p className="mt-1 text-sm text-muted">Bikes, benches, racks and more. Until then your warm-ups and cardio use no equipment.</p>
          <LinkButton to="/quiz?edit=equipment" variant="primary" size="sm" className="mt-3">Update my equipment</LinkButton>
        </Card>
      )

  if (STEP.plan) {
    const now = which === 'this' && todayPlan
    const blocks: Partial<Record<PartId, ReactNode>> = {
      tracker: now && <Tracker p={p} days={days} onOpen={() => setDayOpen(true)} />,
      today: parts.today,
      list: now && <TickList p={p} day={todayPlan} />,
      log: now && !store.sessions[todayPlan.date]?.finishedAt && <Fold title="How are you today?" note="Sleep, sore or spent" icon="moon" help="feel"><DayCheckCard workout={!restDay && !todayPlan.doneBy} /><div data-help="spent"><SpentButton /></div></Fold>,
      week: parts.week,
    }
    const order = shownParts(store.look), put = (id: PartId) => <div key={id} className="space-y-4 empty:hidden">{blocks[id]}</div>
    return (
      <Screen title={greet(p.name)} kicker={dateLine} subtitle={`Week ${weekNo}${deload ? ' · deload' : ''} · ${split.name}`}>
        <SeasonCard />
        {order.slice(0, 2).map(put)}
        <HolidayCard p={p} date={todayKey} />
        <TodayBanner date={todayKey} />
        <GoalsCard only="news" />
        <Inbox>
          {now && !restDay && !todayPlan.doneBy && !store.sessions[todayPlan.date]?.finishedAt && store.prefs.dayCheck !== false && asksFirst(store.checks[todayKey], p.age) && <DayCheckCard workout />}
          {now && !restDay && !todayPlan.doneBy && !store.sessions[todayPlan.date]?.finishedAt && heartAsk && <HeartAsk />}
          {checkin}{joined}{now && <CatchUp p={p} today={todayKey} />}{now && <GameCard p={p} today={todayKey} />}{gear}<AllergyAsk p={p} /><EatsAsk p={p} />
          <MaxDue p={p} /><BirthdayCard /><WelcomeBack /><TimeBanner compact /><HomeAsk /><GoalsCard only="ask" />
        </Inbox>
        <ReminderBanner p={p} />
        {now && <TonightCard p={p} />}
        {order.slice(2).map(put)}
        {now && <VestCard p={p} today={todayKey} />}
        <NotMedical />
        <AddButton p={p} workout={!restDay} />
        {dayOpen && createPortal(<Sheet title="Your day" onClose={() => setDayOpen(false)}>
          <DayLine p={p} />{parts.targets}{store.prefs.streak !== false && <StreakRow days={days} today={todayKey} />}{parts.goal}
        </Sheet>, document.body)}
      </Screen>
    )
  }

  const [first, ...rest] = shownParts(store.look), part = (id: PartId) => <div key={id} className="space-y-4 empty:hidden">{parts[id]}</div>

  return (
    <Screen title={greet(p.name)} kicker={dateLine} subtitle={`Week ${weekNo}${deload ? ' · deload' : ''} · ${split.name}`}
      action={!STEP.plan && <LinkButton to="/more" variant="secondary" size="sm" aria-label="Settings" icon="more">{''}</LinkButton>}>
      <HomeAsk />
      <HolidayCard p={p} date={todayKey} />
      <TodayBanner date={todayKey} />
      <GoalsCard />
      <SeasonCard />
      {/* what they put first comes first, then anything that needs an answer */}
      {part(first)}
      <ReminderBanner p={p} />
      {which === 'this' && <GameCard p={p} today={todayKey} />}
      {which === 'this' && <VestCard p={p} today={todayKey} />}
      {which === 'this' && <CatchUp p={p} today={todayKey} />}
      {which === 'this' && <TonightCard p={p} />}
      <BirthdayCard />
      <WelcomeBack />
      <TimeBanner compact />

      {checkin}
      {joined}
      {gear}

      {rest.map(part)}

      <LinkButton to="/look" variant="ghost" size="sm" block icon="edit">Make it yours: colors, size and order</LinkButton>
      <NotMedical />
    </Screen>
  )
}
