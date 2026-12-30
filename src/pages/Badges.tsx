import type { ReactNode } from 'react'
import { Fold } from '../components/Simple'
import { SIMPLE } from '../lib/simple'
import Road, { NextUp } from '../components/Road'
import { Medal, TrackBar, useBadges } from '../components/badges'
import { Card, LinkButton, Screen, SectionTitle, Why } from '../components/ui'
import { startDate } from '../lib/milestones'
import { sections } from '../lib/timeline'
import { parseYmd } from '../lib/week'
import { useStore } from '../store'

const when = (d: string) => parseYmd(d).toLocaleDateString(undefined, { year: 'numeric', month: 'short', day: 'numeric' })
/** A heading with its badges, or one line that opens in the simple layout. */
const Group = ({ title, note, children }: { title: string; note: string; children: ReactNode }) => (SIMPLE ? <Fold title={title} note={note} icon="trophy" keep={title}>{children}</Fold> : <div><SectionTitle>{title}</SectionTitle>{children}</div>)
/** Every badge on one road, made one section at a time. */
export default function Badges() {
  const b = useBadges(), start = startDate(b.source), done = useStore((s) => s.done), days = useStore((s) => s.profile.daysPerWeek)
  const list = sections(b.source, b.today, days), now = list[list.length - 1], before = list.slice(0, -1).reverse()
  const more = <>
      {start && <Group title="Badges for gains" note={`${b.gains.filter((x) => x.date).length} of ${b.gains.length} earned`}>
        <Card help="gains" className="py-2!">
          <ul className="divide-y divide-line">{[...b.gains.filter((x) => !x.date), ...b.gains.filter((x) => x.date).reverse()].map((x) => (
            <li key={x.id} className="flex items-center gap-3 py-3"><Medal badge={x} locked={!x.date} className="size-16" /><p className="min-w-0 flex-1"><span className="block font-bold leading-tight">{x.name}</span><span className="block text-sm text-muted">{x.date ? x.text : x.how}</span>{(x.date || x.left) && <span className="block text-sm font-semibold text-accent">{x.date ? `Earned ${when(x.date)}` : x.left}</span>}</p></li>
          ))}</ul>
        </Card>
      </Group>}
      {done && <Group title="Holiday badges" note={`${b.holidays.filter((x) => x.date).length} of ${b.holidays.length} earned`}>
        <Card help="holiday-badges">
          <p className="text-sm text-muted">Work out on a holiday, even for a short time, and its badge is yours. Only if you feel like it: a day off with your family is just as good.</p>
          <ul className="mt-4 grid grid-cols-[repeat(auto-fill,minmax(7.5rem,1fr))] gap-x-2 gap-y-5">{b.holidays.map((x) => (
            <li key={x.id} className="text-center"><Medal badge={x} locked={!x.date} className="mx-auto size-24" /><span className="mt-1 block text-sm font-bold leading-tight">{x.name}</span><span className={`block text-xs ${x.date ? 'font-semibold text-accent' : 'text-muted'}`}>{x.date ? `Earned ${when(x.date)}` : `Next: ${when(x.next)}`}</span></li>
          ))}</ul>
        </Card>
      </Group>}
  </>
  return (
    <Screen title="Your badges" kicker="Progress" action={<LinkButton to="/progress" size="sm" icon="back">Progress</LinkButton>}>
      <Card tone="hero">
        <p className="text-4xl font-extrabold tabular-nums">{b.total.toLocaleString()}</p>
        <p className="mb-4 text-sm text-muted">{b.total === 1 ? 'workout done' : 'workouts done'}{start ? `, since ${when(start)}` : ''}</p>
        <div className="space-y-6"><TrackBar track={b.workouts} title="Next workout badge" />{b.time && <TrackBar track={b.time} title="Next time badge" />}</div>
        <Why>We count the days you train, so your total never goes down. Rest days and weeks off take nothing away. A year counts when it has at least 12 workouts.</Why>
      </Card>
      {!SIMPLE && more}
      {b.list.length > 0 && <LinkButton to="/story" block icon="trophy">See my whole story</LinkButton>}
      {!now && done && <Card><p className="text-sm">Your first badge comes with your first workout.</p><LinkButton to="/workout" size="sm" className="mt-3">Go to my workout</LinkButton></Card>}
      {now && <div>
        <SectionTitle>{now.title}</SectionTitle>
        <Card help="road"><p className="mb-4 text-center text-sm text-muted">{now.got} of {now.stops.length} badges so far</p><Road section={now} /><NextUp k={list.length} /></Card>
      </div>}
      {SIMPLE && more}
      {before.map((x) => (
        <details key={x.title} className="rounded-3xl border border-line bg-surface p-4">
          <summary className="flex min-h-11 cursor-pointer flex-wrap items-center justify-between gap-x-3 font-bold">{x.title}<span className="text-sm font-semibold text-accent">Done, {x.got} badges</span></summary>
          <div className="mt-4"><Road section={x} /></div>
        </details>
      ))}
    </Screen>
  )
}
