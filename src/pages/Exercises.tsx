import { useMemo, useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import Demo from '../components/Demo'
import Icon from '../components/Icon'
import { Badge, Card, LinkButton, Screen, inputCls } from '../components/ui'
import { EXERCISES, EXERCISE_BY_ID, needsOf, type Exercise } from '../data/exercises'
import { GEAR_NAME } from '../data/gear'

const cap = (s: string) => s[0].toUpperCase() + s.slice(1)
const gearText = (e: Exercise) => cap(needsOf(e).map((n) => (Array.isArray(n) ? n.map((g) => GEAR_NAME[g].toLowerCase()).join(' or ') : GEAR_NAME[n].toLowerCase())).join(', ') || 'nothing')

function One({ ex }: { ex: Exercise }) {
  return (
    <Screen title={ex.name} action={<LinkButton to="/exercises" size="sm" icon="back">All</LinkButton>}>
      <Card>
        <Demo ex={ex} />
        <dl className="mt-4 space-y-2 text-sm">
          <div><dt className="font-semibold">Works most</dt><dd className="text-muted">{cap(ex.primary.join(', '))}</dd></div>
          {ex.secondary.length > 0 && <div><dt className="font-semibold">Also helps</dt><dd className="text-muted">{cap(ex.secondary.join(', '))}</dd></div>}
          <div><dt className="font-semibold">You need</dt><dd className="text-muted">{gearText(ex)}</dd></div>
        </dl>
      </Card>
      <Card><h2 className="font-bold">How to do it</h2><ol className="mt-2 list-decimal space-y-1 pl-5 text-sm text-muted">{ex.steps.map((s) => <li key={s}>{s}</li>)}</ol></Card>
    </Screen>
  )
}

/** Every exercise in the app, with its demo. */
export default function Exercises() {
  const { id } = useParams()
  const [q, setQ] = useState('')
  const list = useMemo(() => {
    const words = q.toLowerCase().split(/\s+/).filter(Boolean)
    return EXERCISES.filter((e) => { const t = `${e.name} ${e.primary.join(' ')} ${e.secondary.join(' ')} ${gearText(e)}`.toLowerCase(); return words.every((w) => t.includes(w)) })
  }, [q])
  const one = id ? EXERCISE_BY_ID[id] : undefined
  if (one) return <One key={one.id} ex={one} />
  return (
    <Screen title="Exercise library" subtitle="See how each one is done." action={<LinkButton to="/workout" size="sm" icon="back">Workout</LinkButton>}>
      <input type="search" aria-label="Search exercises" placeholder="Search by name, muscle or equipment" className={inputCls} value={q} onChange={(e) => setQ(e.target.value)} autoComplete="off" />
      <ul className="mt-3 divide-y divide-line rounded-2xl border border-line bg-surface">
        {list.map((e) => (
          <li key={e.id}>
            <Link to={`/exercises/${e.id}`} className="flex min-h-16 items-center gap-3 p-2 pr-3">
              {e.demo?.type === 'clip' ? <img src={e.demo.poster} alt="" loading="lazy" width={56} height={56} className="size-14 shrink-0 rounded-xl object-cover" /> : <span aria-hidden className="flex size-14 shrink-0 items-center justify-center rounded-xl bg-surface2 text-muted"><Icon name="play" /></span>}
              <span className="min-w-0 flex-1"><span className="block font-semibold">{e.name}</span><span className="block text-sm text-muted">{cap(e.primary.join(', '))}</span></span>
              {e.demo?.type === 'clip' && <Badge>3D demo</Badge>}
            </Link>
          </li>
        ))}
      </ul>
      {list.length === 0 && <p className="mt-3 text-muted">Nothing found. Try a muscle, such as chest.</p>}
    </Screen>
  )
}
