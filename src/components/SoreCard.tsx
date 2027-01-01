import { SORE_SPOTS } from '../data/sore'
import { reliefFor, soreUrgent, soreWarning, tapSore, type Sore } from '../lib/sore'
import { useStore } from '../store'
import { MoveDemo } from './Demo'
import { Card, Chip, LinkButton, Why } from './ui'

/** The one question after a workout: "Are you sore?" Tap the spots, and easy things to do for them show right below. Always optional. */
export default function SoreCard({ sore, onChange }: { sore: Sore | undefined; onChange: (s: Sore | undefined) => void }) {
  const { age = 0, injuries = [] } = useStore((s) => s.profile) // no age yet: the under-18 words
  const spots = SORE_SPOTS.filter((x) => sore?.includes(x.id)).map((x) => ({ ...x, todo: reliefFor(x.id, injuries) }))
  return (
    <Card help="sore">
      <h2 className="font-bold" id="sore-q">Are you sore?</h2>
      <p className="mt-1 text-sm text-muted">Tap every spot that is sore, and see what can help.</p>
      <div role="group" aria-labelledby="sore-q" className="mt-3 flex flex-wrap gap-2">
        <Chip on={sore?.length === 0} onClick={() => onChange(sore?.length === 0 ? undefined : [])}>Not sore</Chip>
        {SORE_SPOTS.map((x) => <Chip key={x.id} on={!!sore?.includes(x.id)} onClick={() => onChange(tapSore(sore, x.id))}>{x.label}</Chip>)}
      </div>
      <div role="status">{sore?.length === 0 && <p className="mt-3 text-sm">Good. Soreness often starts a day later. If it does, tap this day at the top of Workout and come back here.</p>}</div>
      {spots.length > 0 && (
        <>
          <p className="mt-4 text-sm">Go easy, about 30 seconds each, on both sides. It should never hurt.</p>
          {spots.map((x) => (
            <section key={x.id} aria-label={x.label} className="mt-3 rounded-2xl bg-surface2 p-3">
              <h3 className="font-semibold">{x.label}</h3>
              {x.todo.length > 0
                ? <ul className="mt-1 space-y-2 text-sm">{x.todo.map((r) => <li key={r.kind + (r.name ?? '')}><b>{r.kind === 'Foam roller' ? 'Foam roller, if you have one' : `${r.kind}: ${r.name}`}</b><span className="block text-muted">{r.how}</span><MoveDemo id={r.id} name={r.name ?? `Foam roll: ${x.label.toLowerCase()}`} className="mt-2" /></li>)}</ul>
                : <p className="mt-1 text-sm text-muted">Because of the sore spots in your answers, just rest it and take an easy walk.</p>}
            </section>
          ))}
          <LinkButton to="/recovery" size="sm" block className="mt-3">All recovery ideas, with a timer</LinkButton>
          <p className="mt-3 text-sm">An easy walk is good for any sore spot. Rest it until it feels better.</p>
          <div className="mt-3 rounded-2xl border border-line p-3 text-sm"><p className="font-semibold">{soreWarning(age)}</p><p className="mt-1">{soreUrgent(age)}</p></div>
          <Why>Sore muscles are normal after new or hard work, and mostly get better by themselves in a few days. In studies a foam roller eased soreness a little. Stretching hardly changed it, but it can feel good and keeps you moving. Your answer does not change your plan.</Why>
        </>
      )}
    </Card>
  )
}
