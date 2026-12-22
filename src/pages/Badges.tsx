import { Card, LinkButton, Screen, SectionTitle, Why } from '../components/ui'
import { Medal, StoryLines, TrackBar, useBadges } from '../components/badges'
import { monthsAfter, startDate } from '../lib/milestones'
import { parseYmd } from '../lib/week'
import { useStore } from '../store'

const when = (d: string) => parseYmd(d).toLocaleDateString(undefined, { year: 'numeric', month: 'short', day: 'numeric' })
/** Every badge, and the story behind the big dates, to look back on. */
export default function Badges() {
  const b = useBadges(), start = startDate(b.source), done = useStore((s) => s.done)
  const list = [...b.list].reverse()
  return (
    <Screen title="Your badges" kicker="Progress" action={<LinkButton to="/progress" size="sm" icon="back">Progress</LinkButton>}>
      <Card tone="hero">
        <p className="text-4xl font-extrabold tabular-nums">{b.total.toLocaleString()}</p>
        <p className="mb-4 text-sm text-muted">{b.total === 1 ? 'workout done' : 'workouts done'}{start ? `, since ${when(start)}` : ''}</p>
        <div className="space-y-5"><TrackBar track={b.workouts} title="Next workout badge" />{b.time && <TrackBar track={b.time} title="Next time badge" />}</div>
        <Why>We count the days you train, so your total never goes down. Rest days and weeks off take nothing away. A year counts when it has at least 12 workouts.</Why>
      </Card>
      {list.length === 0 && done && <Card><p className="text-sm">Your first badge comes with your first workout.</p><LinkButton to="/workout" size="sm" className="mt-3">Go to my workout</LinkButton></Card>}
      {list.length > 0 && <div>
        <SectionTitle>Earned</SectionTitle>
        <ul className="space-y-3">{list.map((x) => {
          const m = x.kind === 'time' ? Number(x.id.split(':')[1]) : 0
          return (
            <li key={x.id}><Card>
              <div className="flex flex-wrap items-center gap-3"><Medal badge={x} /><div className="min-w-[min(100%,9rem)] flex-1"><h3 className={x.size === 'big' ? 'text-xl font-extrabold' : 'font-bold'}>{x.name}</h3><p className="text-sm">{x.text}</p><p className="text-xs text-muted">{when(x.date)}</p></div></div>
              {m >= 6 && start && <details className="mt-2"><summary className="flex min-h-11 cursor-pointer items-center text-sm font-semibold text-accent">Look back</summary><StoryLines from={m >= 12 ? monthsAfter(x.date, -12) : start} to={x.date} /></details>}
            </Card></li>
          )
        })}</ul>
      </div>}
    </Screen>
  )
}
