import { useEffect, useMemo, useState } from 'react'
import { Navigate } from 'react-router-dom'
import { isComplete, useStore } from '../store'
import { calorieTarget, maintenanceKcal, proteinTarget, surplusFor, weeklyGainRange } from '../lib/nutrition'
import { LEVEL_INFO, activityNames, effectiveTrainingDays, fitNotes, hasSports } from '../lib/plan'
import { addDays, logsInWeek, movesForWeek, planWeek, weekKey, weekdayIndex, weeklyKcalAdjust, type DayPlan } from '../lib/week'
import { isDeloadWeek, programWeek } from '../lib/program'
import { fmtWeight } from '../lib/units'
import { greet } from '../lib/name'
import { buildWeekIcs, reminderText, workoutLabel } from '../lib/reminders'
import { downloadIcs } from '../lib/ics'
import { Badge, Button, Card, LinkButton, Screen, SectionTitle, Segmented, Stat, Why, WhyPanel, cx } from '../components/ui'
import Icon from '../components/Icon'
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
  const [sel, setSel] = useState<number | undefined>()
  const [info, setInfo] = useState<'kcal' | 'protein' | undefined>()
  const [notesOpen, setNotesOpen] = useState(false)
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

  const shown = days[sel ?? (todayPlan ? weekdayIndex(today) : 0)]
  const dateLine = today.toLocaleDateString(undefined, { weekday: 'long', month: 'long', day: 'numeric' })
  const dayKcal = (todayPlan ?? days[0]).kcal ?? kcal + adj
  const dayProtein = (todayPlan ?? days[0]).protein ?? protein.grams
  const restDay = !!todayPlan && todayPlan.focus === 'Rest'
  const sportDay = !!todayPlan?.busy

  return (
    <Screen title={greet(p.name)} kicker={dateLine} subtitle={`Week ${weekNo}${deload ? ' · deload' : ''} · ${split.name}`}
      action={<LinkButton to="/more" variant="secondary" size="sm" aria-label="Settings" icon="more">{''}</LinkButton>}>
      <ReminderBanner text={banner} />

      {sports && needsCheckin && (
        <Card tone={isSunday ? 'hero' : 'default'}>
          <div className="flex items-start gap-3">
            <Icon name="calendar" size={22} className="mt-0.5 text-accent" />
            <div className="flex-1">
              <h2 className="font-bold">{isSunday ? 'Sunday check-in' : 'Plan next week'}</h2>
              <p className="mt-1 text-sm text-muted">Which days is your sport next week? We rebuild your workouts around them.</p>
              <LinkButton to="/checkin" variant={isSunday ? 'primary' : 'secondary'} size="sm" className="mt-3">Start the check-in</LinkButton>
            </div>
          </div>
        </Card>
      )}

      {which === 'this' && todayPlan && (
        <Card tone={restDay ? 'default' : 'hero'}>
          <p className="text-xs font-semibold uppercase tracking-widest text-muted">Today</p>
          {restDay ? (
            <>
              <h2 className="mt-1 text-2xl font-extrabold">{sportDay ? 'Sport day' : 'Rest day'}</h2>
              <p className="mt-1 text-sm text-muted">{sportDay ? `Enjoy your ${mine || 'activity'}. Eat well around it.` : 'Muscle grows while you recover. Hit your calories and protein.'}</p>
            </>
          ) : (
            <>
              <h2 className="mt-1 text-2xl font-extrabold">{todayPlan.focus} workout{todayPlan.light ? ' (light)' : ''}</h2>
              <p className="mt-1 flex flex-wrap gap-1.5 text-sm text-muted">{Object.entries(todayPlan.sets).map(([r, n]) => <Badge key={r} tone="accent">{r} · {n} sets</Badge>)}{deload && <Badge>deload</Badge>}{todayPlan.busy && <Badge>+ sport</Badge>}</p>
              <LinkButton to="/workout" variant="primary" size="lg" block icon="bolt" className="mt-4">Start workout</LinkButton>
            </>
          )}
        </Card>
      )}

      <div>
        <div className="flex gap-3">
          <Stat label={todayPlan ? 'Calories today' : 'Calories'} value={dayKcal.toLocaleString()} unit="kcal" badge={adj ? `+${adj}` : undefined} onInfo={() => setInfo(info === 'kcal' ? undefined : 'kcal')} infoOpen={info === 'kcal'} />
          <Stat label={todayPlan ? 'Protein today' : 'Protein'} value={dayProtein} unit="g" onInfo={() => setInfo(info === 'protein' ? undefined : 'protein')} infoOpen={info === 'protein'} />
        </div>
        {info === 'kcal' && (
          <div className="mt-2"><WhyPanel>
            Your body burns about {maint.toLocaleString()} kcal a day (Mifflin-St Jeor formula × {factorText(effDays)} for {effDays} active days a week{sports ? ', counting your sport' : ''}).
            We add {surplusFor(p.goal)} kcal for a {p.goal === 'hard' ? 'hard gainer' : 'lean bulk'} so you gain about {fmtWeight(gain.min, units)} to {fmtWeight(gain.max, units)} a week.
            {adj ? ` Plus ${adj} kcal this week: ${lastWeek.why}` : ''}
            {todayPlan?.spent ? ' Plus a little extra today because you felt Spent.' : ''}
          </WhyPanel></div>
        )}
        {info === 'protein' && (
          <div className="mt-2"><WhyPanel>
            1.8 g per kg of body weight ({fmtWeight(p.weightKg, units)}). Anything from {protein.min} to {protein.max} g works. Hitting it matters more than the exact number.
            {todayPlan?.spent ? ' We add 10 g on a Spent day to help recovery.' : ''}
          </WhyPanel></div>
        )}
      </div>

      {sports && <ActivityLogCard weekLogsIds={weekLogIds} />}

      <Card>
        <Segmented label="Week" value={which} onChange={(w) => { setWhich(w); setSel(undefined) }} options={[{ v: 'this', label: 'This week' }, { v: 'next', label: 'Next week' }]} />
        <ol className="mt-4 grid grid-cols-7 gap-1.5" aria-label="Week schedule">
          {days.map((d, i) => {
            const isToday = todayPlan?.day === d.day
            const on = shown?.day === d.day
            const lift = d.focus !== 'Rest'
            return (
              <li key={d.name}>
                <button onClick={() => setSel(i)} aria-pressed={on} aria-label={`${d.name}: ${d.focus}${d.busy ? ', sport' : ''}${isToday ? ', today' : ''}`}
                  className={cx('flex min-h-[4.25rem] w-full flex-col items-center justify-between rounded-2xl border py-2 text-xs transition',
                    on ? 'border-accent bg-accent/15' : 'border-line bg-surface2', isToday && !on && 'border-accent/50')}>
                  <span className={cx('font-semibold', isToday ? 'text-accent' : 'text-muted')}>{d.name.slice(0, 3)}</span>
                  <span className={cx('flex size-7 items-center justify-center rounded-full', lift ? 'bg-accent text-accent-ink' : d.busy ? 'bg-text/15 text-text' : 'text-muted')}>
                    <Icon name={lift ? 'workout' : d.busy ? 'bolt' : 'moon'} size={14} />
                  </span>
                </button>
              </li>
            )
          })}
        </ol>
        {shown && (
          <div className="rise mt-3 rounded-2xl bg-surface2 p-3" aria-live="polite">
            <p className="flex items-baseline justify-between"><span className="font-bold">{shown.name}</span><span className={cx('font-semibold', shown.focus === 'Rest' ? 'text-muted' : 'text-accent')}>{shown.focus}{shown.light ? ' (light)' : ''}</span></p>
            <p className="mt-1 text-sm text-muted">
              {shown.focus !== 'Rest' ? `${setsText(shown)}${shown.shrunk ? ' · shrunk' : ''}. ` : ''}
              {shown.busy ? `Plus your ${mine || 'activity'}. ` : ''}
              {shown.movedFrom !== undefined ? `Moved from ${days[shown.movedFrom].name}. ` : ''}
              {shown.movedTo !== undefined ? `Moved to ${days[shown.movedTo].name}. ` : ''}
              {shown.spent ? 'Spent day: +200 kcal and +10 g protein. ' : ''}
              {shown.kcal.toLocaleString()} kcal · {shown.protein} g protein.
            </p>
          </div>
        )}
        <Why>
          {split.why} Your level is <b>{lvl.label}</b>: {lvl.note} Big lifts use 6 to 10 reps, other lifts 8 to 12, 3 sets each.
          Every 5th week is a lighter deload (week 5, 10, 15 and so on).
          {focus !== 'both' && ` You chose to focus on your ${focus} body, so those exercises get 4 sets instead of 3.`}
          {p.liftOnTop === 'lighter' && ' Lifting on a sports day is shorter, with one set fewer.'}
          {override ? ' Your sports days come from your Sunday check-in.' : ''}
        </Why>
        {wantsFile && (
          <Button variant="secondary" block icon="calendar" className="mt-2" onClick={() => downloadIcs(`muscle-app-${key}.ics`, buildWeekIcs(days, p.name, p.sessionMins ?? 60, p.remindCount ?? 'workouts'))}>
            Add this week to my calendar
          </Button>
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
              {notes.length > 0 && <><SectionTitle>What changed this week</SectionTitle><ul className="space-y-2 text-sm text-muted">{notes.map((n) => <li key={n}>{n}</li>)}</ul></>}
              {fit.length > 0 && <><div className="mt-3"><SectionTitle>Fitting around what you do</SectionTitle></div><ul className="space-y-2 text-sm text-muted">{fit.map((n) => <li key={n}>{n}</li>)}</ul>
                <Why>You told us you already do {mine}. We place lifting on the other days, avoid back-to-back lifting days, and keep Sunday free when we can.</Why></>}
            </div>
          )}
        </Card>
      )}
    </Screen>
  )
}
