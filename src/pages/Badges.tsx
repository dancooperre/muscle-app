import Road, { NextUp } from '../components/Road'
import { TrackBar, useBadges } from '../components/badges'
import { Card, LinkButton, Screen, SectionTitle, Why } from '../components/ui'
import { startDate } from '../lib/milestones'
import { sections } from '../lib/timeline'
import { parseYmd } from '../lib/week'
import { useStore } from '../store'

const when = (d: string) => parseYmd(d).toLocaleDateString(undefined, { year: 'numeric', month: 'short', day: 'numeric' })
/** Every badge on one road, made one section at a time. */
export default function Badges() {
  const b = useBadges(), start = startDate(b.source), done = useStore((s) => s.done), days = useStore((s) => s.profile.daysPerWeek)
  const list = sections(b.source, b.today, days), now = list[list.length - 1], before = list.slice(0, -1).reverse()
  return (
    <Screen title="Your badges" kicker="Progress" action={<LinkButton to="/progress" size="sm" icon="back">Progress</LinkButton>}>
      <Card tone="hero">
        <p className="text-4xl font-extrabold tabular-nums">{b.total.toLocaleString()}</p>
        <p className="mb-4 text-sm text-muted">{b.total === 1 ? 'workout done' : 'workouts done'}{start ? `, since ${when(start)}` : ''}</p>
        <div className="space-y-6"><TrackBar track={b.workouts} title="Next workout badge" />{b.time && <TrackBar track={b.time} title="Next time badge" />}</div>
        <Why>We count the days you train, so your total never goes down. Rest days and weeks off take nothing away. A year counts when it has at least 12 workouts.</Why>
      </Card>
      {b.list.length > 0 && <LinkButton to="/story" block icon="trophy">See my whole story</LinkButton>}
      {!now && done && <Card><p className="text-sm">Your first badge comes with your first workout.</p><LinkButton to="/workout" size="sm" className="mt-3">Go to my workout</LinkButton></Card>}
      {now && <div>
        <SectionTitle>{now.title}</SectionTitle>
        <Card help="road"><p className="mb-4 text-center text-sm text-muted">{now.got} of {now.stops.length} badges so far</p><Road section={now} /><NextUp k={list.length} /></Card>
      </div>}
      {before.map((x) => (
        <details key={x.title} className="rounded-3xl border border-line bg-surface p-4">
          <summary className="flex min-h-11 cursor-pointer flex-wrap items-center justify-between gap-x-3 font-bold">{x.title}<span className="text-sm font-semibold text-accent">Done, {x.got} badges</span></summary>
          <div className="mt-4"><Road section={x} /></div>
        </details>
      ))}
    </Screen>
  )
}
