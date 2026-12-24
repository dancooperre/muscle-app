import { useState } from 'react'
import { Navigate } from 'react-router-dom'
import { useStore, isComplete } from '../store'
import { Button, LinkButton } from '../components/ui'
import Testing from '../components/Testing'
import NotMedical from '../components/NotMedical'
import DataCard from '../components/DataCard'
import Icon, { type IconName } from '../components/Icon'
import { cleanName, greet } from '../lib/name'
import logo from '../assets/logo-v2.jpg'

const points: { icon: IconName; t: string; d: string }[] = [
  { icon: 'workout', t: 'A workout plan built for you', d: 'Fits your level, your days and the weights you own.' },
  { icon: 'eat', t: 'Shakes that make eating easy', d: 'High-calorie shakes matched to your appetite.' },
  { icon: 'progress', t: 'Progress that adjusts itself', d: 'Weight trend, lifts and weekly calorie tweaks.' },
  { icon: 'lock', t: 'No account, no cost', d: 'Everything stays on your phone.' },
]

export default function Home() {
  const [moving, setMoving] = useState(false)
  const profile = useStore((s) => s.profile)
  const done = useStore((s) => s.done)
  const started = Object.keys(profile).length > 0
  if (done && isComplete(profile)) return <Navigate to="/plan" replace />
  const name = cleanName(profile.name)
  return (
    <main className="rise mx-auto flex min-h-dvh w-full max-w-md flex-col px-5 pt-[max(2.5rem,env(safe-area-inset-top))] md:max-w-xl">
      <img src={logo} alt="Flexed arm and M logo" width={320} height={320} className="mx-auto size-56 rounded-3xl object-cover" />
      <p className="sr-only">Muscle App</p>
      {name && <p className="mt-8 text-lg font-semibold">{greet(profile.name)}</p>}
      <h1 className={`${name ? 'mt-1' : 'mt-8'} text-[2.5rem] font-extrabold leading-[1.05] tracking-tight`}>Eat more.<br />Lift smart.<br /><span className="text-accent">Gain muscle.</span></h1>
      <p className="mt-4 text-lg text-muted">Answer a few quick questions. Get your daily calories and protein, a weekly training plan and shakes that make the extra food easy.</p>
      <ul className="mt-8 space-y-3">
        {points.map((p) => (
          <li key={p.t} className="flex items-center gap-4 rounded-3xl border border-line bg-surface p-4">
            <span className="flex size-11 shrink-0 items-center justify-center rounded-2xl bg-accent/15 text-accent"><Icon name={p.icon} size={22} /></span>
            <div><p className="font-semibold">{p.t}</p><p className="text-sm text-muted">{p.d}</p></div>
          </li>
        ))}
      </ul>
      <div className="mt-4"><Testing /></div>
      <div className="mt-4"><NotMedical /></div>
      <div className="mt-4">
        {moving ? <DataCard importOnly /> : <Button variant="ghost" block onClick={() => setMoving(true)}>Used the app before? Import your backup</Button>}
      </div>
      <div className="sticky bottom-0 mt-auto bg-gradient-to-t from-bg via-bg to-transparent pb-[max(1.25rem,env(safe-area-inset-bottom))] pt-10">
        <LinkButton to="/quiz" variant="primary" size="lg" block>{started ? 'Continue quiz' : 'Start'}</LinkButton>
        <p className="mt-2 text-center text-xs text-muted">Takes about 2 minutes. Free. <a className="inline-flex min-h-11 items-center underline" href="about.html">About</a> · <a className="inline-flex min-h-11 items-center underline" href="privacy.html">Privacy policy</a></p>
      </div>
    </main>
  )
}
