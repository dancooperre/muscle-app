import { Navigate, Link } from 'react-router-dom'
import { isComplete, useStore } from '../store'
import { calorieTarget, maintenanceKcal, proteinTarget, surplusFor, weeklyGainRange } from '../lib/nutrition'
import { LEVEL_INFO, weeklySchedule } from '../lib/plan'
import { fmtWeight } from '../lib/units'
import { Card, Page, Why, btnGhost } from '../components/ui'

export default function Plan() {
  const profile = useStore((s) => s.profile)
  const units = useStore((s) => s.units)
  if (!isComplete(profile)) return <Navigate to="/quiz" replace />
  const p = profile

  const maint = maintenanceKcal(p.sex, p.weightKg, p.heightCm, p.age, p.daysPerWeek)
  const kcal = calorieTarget({ sex: p.sex, kg: p.weightKg, cm: p.heightCm, age: p.age, days: p.daysPerWeek, goal: p.goal })
  const protein = proteinTarget(p.weightKg)
  const gain = weeklyGainRange(p.weightKg)
  const { split, week } = weeklySchedule(p.level, p.daysPerWeek)
  const lvl = LEVEL_INFO[p.level]

  return (
    <Page title="My plan">
      <Card>
        <p className="text-sm text-muted">Daily calories</p>
        <p className="text-4xl font-extrabold text-accent">{kcal.toLocaleString()} <span className="text-lg font-medium text-muted">kcal</span></p>
        <Why>
          Your body burns about {maint.toLocaleString()} kcal a day (Mifflin-St Jeor formula × {p.daysPerWeek <= 3 ? '1.45' : p.daysPerWeek === 4 ? '1.55' : '1.65'} for {p.daysPerWeek} training days).
          We add {surplusFor(p.goal)} kcal for a {p.goal === 'hard' ? 'hard gainer' : 'lean bulk'} so you gain about {fmtWeight(gain.min, units)} to {fmtWeight(gain.max, units)} a week. We re-check this against your weight trend.
        </Why>
      </Card>

      <Card>
        <p className="text-sm text-muted">Daily protein</p>
        <p className="text-4xl font-extrabold text-accent">{protein.grams} <span className="text-lg font-medium text-muted">g</span></p>
        <Why>
          1.8 g per kg of body weight ({fmtWeight(p.weightKg, units)}). Anything from {protein.min} to {protein.max} g works. Hitting it matters more than the exact number.
        </Why>
      </Card>

      <Card>
        <div className="flex items-baseline justify-between">
          <h2 className="text-lg font-bold">This week</h2>
          <span className="text-sm text-muted">{split.name}</span>
        </div>
        <ul className="mt-3 divide-y divide-line">
          {week.map((d) => (
            <li key={d.name} className="flex min-h-11 items-center justify-between">
              <span className="font-medium">{d.name}</span>
              <span className={d.focus === 'Rest' ? 'text-muted' : 'font-semibold text-accent'}>{d.focus}</span>
            </li>
          ))}
        </ul>
        <Why>
          {split.why} Your level is <b>{lvl.label}</b>: {lvl.note} Big lifts use 6 to 10 reps, other lifts 8 to 12, 3 sets each.
          Every 5th week is a lighter deload.
        </Why>
        <p className="mt-2 text-xs text-muted">Exercises and weights arrive in the Workout tab (next step).</p>
      </Card>

      <Link to="/more" className={`${btnGhost} w-full`}>Edit answers and settings</Link>
    </Page>
  )
}
