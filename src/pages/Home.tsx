import { Link } from 'react-router-dom'
import { useStore, isComplete } from '../store'
import { btnPrimary } from '../components/ui'
import { cleanName, greet } from '../lib/name'

const points = [
  ['🏋️', 'A workout plan built for you', 'Fits your level, days and the weights you own.'],
  ['🥛', 'Shakes and eating', 'Easy high-calorie shakes that match your appetite.'],
  ['📈', 'Track your progress', 'Weight trend, lifts and weekly adjustments.'],
  ['🔒', 'No account, no cost', 'Everything stays on your phone.'],
]

export default function Home() {
  const profile = useStore((s) => s.profile)
  const done = useStore((s) => s.done)
  const started = Object.keys(profile).length > 0
  return (
    <main className="mx-auto flex min-h-dvh w-full max-w-md flex-col px-5 pb-10 pt-12" style={{ paddingBottom: 'max(2.5rem, env(safe-area-inset-bottom))' }}>
      {cleanName(profile.name) && <p className="text-lg font-semibold">{greet(profile.name)} 👋</p>}
      <p className="mt-1 text-sm font-semibold uppercase tracking-widest text-accent">Free muscle gain planner</p>
      <h1 className="mt-3 text-4xl font-extrabold leading-tight">Eat more. Lift smart. Gain muscle.</h1>
      <p className="mt-4 text-muted">
        Answer a few quick questions and get a daily calorie and protein target, a weekly training plan and
        shakes that make the extra calories easy.
      </p>
      <ul className="mt-8 space-y-4">
        {points.map(([icon, t, d]) => (
          <li key={t} className="flex gap-3">
            <span aria-hidden className="text-2xl">{icon}</span>
            <div><p className="font-semibold">{t}</p><p className="text-sm text-muted">{d}</p></div>
          </li>
        ))}
      </ul>
      <div className="mt-auto space-y-3 pt-10">
        {done && isComplete(profile) ? (
          <Link to="/plan" className={btnPrimary}>Open my plan</Link>
        ) : (
          <Link to="/quiz" className={btnPrimary}>{started ? 'Continue quiz' : 'Start'}</Link>
        )}
        <p className="text-center text-xs text-muted">Takes about 2 minutes.</p>
      </div>
    </main>
  )
}
