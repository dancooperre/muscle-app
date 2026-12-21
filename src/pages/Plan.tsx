import { useEffect, useMemo, useState } from 'react'
import { Navigate, Link } from 'react-router-dom'
import { isComplete, useStore } from '../store'
import { calorieTarget, maintenanceKcal, proteinTarget, surplusFor, weeklyGainRange } from '../lib/nutrition'
import { LEVEL_INFO, activityNames, effectiveTrainingDays, fitNotes, hasSports } from '../lib/plan'
import { addDays, logsInWeek, movesForWeek, planWeek, weekKey, weekdayIndex, weeklyKcalAdjust, type DayPlan } from '../lib/week'
import { isDeloadWeek, programWeek } from '../lib/program'
import { fmtWeight } from '../lib/units'
import { greet } from '../lib/name'
import { buildWeekIcs, reminderText, workoutLabel } from '../lib/reminders'
import { downloadIcs } from '../lib/ics'
import { Card, Page, Why, btnGhost } from '../components/ui'
import ActivityLogCard from '../components/ActivityLogCard'
import ReminderBanner from '../components/ReminderBanner'

const factorText = (d: number) => (d <= 3 ? '1.45' : d === 4 ? '1.55' : '1.65')
const setsText = (d: DayPlan) => Object.entries(d.sets).map(([r, n]) => `${r} ${n} sets`).join(' · ')

export default function Plan() {
  const profile = useStore((s) => s.profile)
  const units = useStore((s) => s.units)
  const logs = useStore((s) => s.logs)
  const weeks = useStore((s) => s.weeks)
  const moves = useStore((s) => s.moves)
  const programStart = useStore((s) => s.programStart)
  const ensureStart = useStore((s) => s.ensureStart)
  const [which, setWhich] = useState<'this' | 'next'>('this')
  const today = useMemo(() => new Date(), [])
  useEffect(() => { ensureStart(weekKey(today)) }, [ensureStart, today])
  if (!isComplete(profile)) return <Navigate to="/quiz" replace />
  const p = profile

  const effDays = effectiveTrainingDays(p)
  const maint = maintenanceKcal(p.sex, p.weightKg, p.heightCm, p.age, effDays)
  const kcal = calorieTarget({ sex: p.sex, kg: p.weightKg, cm: p.heightCm, age: p.age, days: effDays, goal: p.goal })
  const protein = proteinTarget(p.weightKg)
  const gain = weeklyGainRange(p.weightKg)
  const lvl = LEVEL_INFO[p.level]
  const focus = p.focus ?? 'both'
  const sports = hasSports(p)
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
  const wk = planWeek({ profile: p, key, baseKcal: kcal, baseProtein: protein.grams, sportsDays: override?.sportsDays, logs, kcalAdjust: adj, deload, moves: movesForWeek(moves, key) })
  const { split, days, notes } = wk
  const fit = fitNotes({ ...p, week: days })
  const todayPlan = which === 'this' ? days[weekdayIndex(today)] : undefined
  const isSunday = today.getDay() === 0
  const needsCheckin = sports && !weeks[nextKey]?.acceptedAt
  const methods = p.remindMethods ?? []
  const wantsFile = methods.includes('calendar') || methods.includes('other')
  const weekLogIds = logsInWeek(logs, thisKey).map((l) => l.id)

  const banner = reminderText('morning', p.name, {
    workout: todayPlan ? workoutLabel(todayPlan) : 'your plan', kcal: todayPlan?.kcal ?? kcal, protein: todayPlan?.protein ?? protein.grams,
  })

  return (
    <Page title={greet(p.name)} kicker="My plan">
      <ReminderBanner text={banner} />

      {sports && needsCheckin && (
        <Card className={isSunday ? 'border-accent' : ''}>
          <h2 className="text-lg font-bold">{isSunday ? 'Sunday check-in' : 'Plan next week'}</h2>
          <p className="mt-1 text-sm text-muted">How many sports days do you have this coming week, and which days? We rebuild your workouts around them.</p>
          <Link to="/checkin" className={`${btnGhost} mt-3 w-full ${isSunday ? 'border-accent text-accent' : ''}`}>Start the check-in</Link>
        </Card>
      )}

      <Card>
        <p className="text-sm text-muted">{todayPlan ? 'Calories today' : 'Daily calories'}</p>
        <p className="text-4xl font-extrabold text-accent">{(todayPlan?.kcal ?? kcal + adj).toLocaleString()} <span className="text-lg font-medium text-muted">kcal</span></p>
        <Why>
          Your body burns about {maint.toLocaleString()} kcal a day (Mifflin-St Jeor formula × {factorText(effDays)} for {effDays} active days a week{sports ? ', counting your sport' : ''}).
          We add {surplusFor(p.goal)} kcal for a {p.goal === 'hard' ? 'hard gainer' : 'lean bulk'} so you gain about {fmtWeight(gain.min, units)} to {fmtWeight(gain.max, units)} a week.
          {adj ? ` Plus ${adj} kcal this week: ${lastWeek.why}` : ''}
          {todayPlan?.spent ? ' Plus a little extra today because you felt Spent.' : ''}
        </Why>
      </Card>

      <Card>
        <p className="text-sm text-muted">{todayPlan ? 'Protein today' : 'Daily protein'}</p>
        <p className="text-4xl font-extrabold text-accent">{todayPlan?.protein ?? protein.grams} <span className="text-lg font-medium text-muted">g</span></p>
        <Why>
          1.8 g per kg of body weight ({fmtWeight(p.weightKg, units)}). Anything from {protein.min} to {protein.max} g works. Hitting it matters more than the exact number.
          {todayPlan?.spent ? ' We add 10 g on a Spent day to help recovery.' : ''}
        </Why>
      </Card>

      {todayPlan && todayPlan.focus !== 'Rest' && (
        <Card>
          <p className="text-sm text-muted">Today's workout</p>
          <p className="text-xl font-bold text-accent">{todayPlan.focus}{todayPlan.light ? ' (light)' : ''}{deload ? ' · deload week' : ''}</p>
          <Link to="/workout" className={`${btnGhost} mt-3 w-full border-accent text-accent`}>Open workout</Link>
        </Card>
      )}

      {sports && <ActivityLogCard weekLogsIds={weekLogIds} />}

      <Card>
        <div className="mb-3 flex gap-1 rounded-xl border border-line p-1" role="group" aria-label="Week">
          {(['this', 'next'] as const).map((w) => (
            <button key={w} aria-pressed={which === w} onClick={() => setWhich(w)} className={`min-h-11 flex-1 rounded-lg font-medium ${which === w ? 'bg-accent text-black' : 'text-muted'}`}>
              {w === 'this' ? 'This week' : 'Next week'}
            </button>
          ))}
        </div>
        <div className="flex items-baseline justify-between">
          <h2 className="text-lg font-bold">Schedule{deload ? ' · deload week' : ''}</h2>
          <span className="text-sm text-muted">{split.name}</span>
        </div>
        <ul className="mt-3 divide-y divide-line">
          {days.map((d) => (
            <li key={d.name} className="flex min-h-11 items-center justify-between py-1">
              <span className="font-medium">{d.name}{todayPlan?.day === d.day && <span className="ml-2 text-xs text-accent">today</span>}</span>
              <span className="text-right">
                <span className={d.focus === 'Rest' ? 'text-muted' : 'font-semibold text-accent'}>{d.focus}{d.light ? ' (light)' : ''}</span>
                {d.focus !== 'Rest' && <span className="block text-xs text-muted">{setsText(d)}{d.shrunk ? ' · shrunk' : ''}</span>}
                {d.movedFrom !== undefined && <span className="block text-xs text-muted">moved from {days[d.movedFrom].name}</span>}
                {d.movedTo !== undefined && <span className="block text-xs text-muted">moved to {days[d.movedTo].name}</span>}
                {d.busy && <span className="block text-xs text-muted">+ your {mine || 'activity'}</span>}
                {d.spent && <span className="block text-xs text-accent">Spent · +200 kcal, +10 g protein</span>}
              </span>
            </li>
          ))}
        </ul>
        <Why>
          {split.why} Your level is <b>{lvl.label}</b>: {lvl.note} Big lifts use 6 to 10 reps, other lifts 8 to 12, 3 sets each.
          Every 5th week is a lighter deload (week 5, 10, 15 and so on).
          {focus !== 'both' && ` You chose to focus on your ${focus} body, so those exercises get 4 sets instead of 3.`}
          {p.liftOnTop === 'lighter' && ' Lifting on a sports day is shorter, with one set fewer.'}
          {override ? ' Your sports days come from your Sunday check-in.' : ''}
        </Why>
        <p className="mt-2 text-xs text-muted">Week {weekNo} of your program. Open the Workout tab for exercises and weights.</p>
        {wantsFile && (
          <button className={`${btnGhost} mt-3 w-full`} onClick={() => downloadIcs(`muscle-app-${key}.ics`, buildWeekIcs(days, p.name, p.sessionMins ?? 60, p.remindCount ?? 'workouts'))}>
            Add this week to my calendar (.ics)
          </button>
        )}
      </Card>

      {notes.length > 0 && (
        <Card>
          <h2 className="text-lg font-bold">What changed this week</h2>
          <ul className="mt-2 space-y-2 text-sm text-muted">{notes.map((n) => <li key={n}>{n}</li>)}</ul>
        </Card>
      )}

      {fit.length > 0 && (
        <Card>
          <h2 className="text-lg font-bold">Fitting around what you do</h2>
          <ul className="mt-2 space-y-2 text-sm text-muted">{fit.map((n) => <li key={n}>{n}</li>)}</ul>
          <Why>You told us you already do {mine}. We place lifting on the other days, avoid back-to-back lifting days, and keep Sunday free when we can.</Why>
        </Card>
      )}

      <Link to="/more" className={`${btnGhost} w-full`}>Edit answers and settings</Link>
    </Page>
  )
}

