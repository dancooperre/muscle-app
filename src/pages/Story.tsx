import { Navigate } from 'react-router-dom'
import Road from '../components/Road'
import { Medal, StoryLines, useBadges } from '../components/badges'
import { Card, LinkButton, Screen, SectionTitle } from '../components/ui'
import { startDate } from '../lib/milestones'
import { majors, sections } from '../lib/timeline'
import { parseYmd } from '../lib/week'
import { useStore } from '../store'

const when = (d: string) => parseYmd(d).toLocaleDateString(undefined, { year: 'numeric', month: 'long', day: 'numeric' })
/** Everything from the first day until now: the numbers, the big moments, and the whole road. */
export default function Story() {
  const b = useBadges(), start = startDate(b.source), days = useStore((s) => s.profile.daysPerWeek)
  if (!start) return <Navigate to="/badges" replace />
  const big = majors(b.list), list = sections(b.source, b.today, days)
  return (
    <Screen title="Your whole story" kicker={`Since ${when(start)}`} action={<LinkButton to="/badges?view=road" size="sm" icon="back">Badges</LinkButton>}>
      <Card tone="hero">
        <h2 className="mb-2 text-xl font-extrabold">Look how far you have come</h2>
        <StoryLines from={start} to={b.today} />
        <p className="mt-3 text-sm"><b>{b.list.length}</b> {b.list.length === 1 ? 'badge' : 'badges'} earned</p>
      </Card>
      <LinkButton to="/year" block icon="calendar">Your year in review</LinkButton>
      {big.length > 0 && <div>
        <SectionTitle>Your big moments</SectionTitle>
        <ul className="space-y-3">{big.map((x, k) => (
          <li key={x.id}><Card>
            <div className="flex flex-wrap items-center justify-center gap-3 text-center"><Medal badge={x} className="size-28" /><div className="min-w-[min(100%,10rem)] flex-1"><h3 className="text-xl font-extrabold">{x.name}</h3><p className="text-sm">{x.text}</p><p className="mt-1 text-xs text-muted">{when(x.date)}</p></div></div>
            <details className="mt-2"><summary className="flex min-h-11 cursor-pointer items-center text-sm font-semibold text-accent">{k ? `Since ${big[k - 1].name}` : 'From the start until then'}</summary><StoryLines from={k ? big[k - 1].date : start} to={x.date} /></details>
          </Card></li>
        ))}</ul>
      </div>}
      {list.map((x) => <div key={x.title}><SectionTitle>{x.title}</SectionTitle><Card><p className="mb-4 text-center text-sm text-muted">{x.workouts.toLocaleString()} {x.workouts === 1 ? 'workout' : 'workouts'}, {x.got} {x.got === 1 ? 'badge' : 'badges'}</p><Road section={x} /></Card></div>)}
    </Screen>
  )
}
