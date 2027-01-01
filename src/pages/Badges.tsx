import { useMemo, useState } from 'react'
import { useSearchParams } from 'react-router-dom'
import BadgeSheet from '../components/BadgeSheet'
import Road, { NextUp } from '../components/Road'
import { Medal, TrackBar, useBadges } from '../components/badges'
import { Button, Card, LinkButton, Screen, SectionTitle, Segmented, Why } from '../components/ui'
import { badgeBook, type Ahead, type AheadGroup } from '../lib/badgebook'
import { startDate, type Badge } from '../lib/milestones'
import { sections } from '../lib/timeline'
import { parseYmd } from '../lib/week'
import { useStore } from '../store'

const when = (d: string) => parseYmd(d).toLocaleDateString(undefined, { year: 'numeric', month: 'short', day: 'numeric' })
type View = 'all' | 'road'
type Open = { badge: Badge; ahead?: undefined } | { ahead: Ahead; badge?: undefined }

/** Every badge in one place: all of them on one tab, and the road on the other. */
export default function Badges() {
  const [params, setParams] = useSearchParams(), view: View = params.get('view') === 'road' ? 'road' : 'all'
  return (
    <Screen title="Your badges" kicker="Progress" action={<LinkButton to="/progress" size="sm" icon="back">Progress</LinkButton>}>
      <Segmented label="What to show" value={view} onChange={(v) => setParams(v === 'road' ? { view: 'road' } : {}, { replace: true })} options={[{ v: 'all', label: 'All badges' }, { v: 'road', label: 'My road' }]} />
      {view === 'all' ? <All /> : <MyRoad />}
    </Screen>
  )
}

/** The ones they have on top, the ones they can still earn below. */
function All() {
  const { source, today } = useBadges(), book = useMemo(() => badgeBook(source, today), [source, today]), [open, setOpen] = useState<Open>()
  const jump = () => document.getElementById('not-yet')?.scrollIntoView({ block: 'start', behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' })
  return (
    <>
      <Card tone="hero" help="badges">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h2 className="text-lg font-bold">{book.have.length ? `${book.have.length} earned` : 'No badges yet'}</h2>
          <Button size="sm" variant="secondary" onClick={jump}>Not earned yet: {book.toGo}</Button>
        </div>
        {book.have.length > 0
          ? <ul aria-label="Badges you earned" className="mt-4 grid grid-cols-[repeat(auto-fill,minmax(5.75rem,1fr))] gap-x-2 gap-y-4">{book.have.map((x) => (
              <li key={x.id}><button type="button" onClick={() => setOpen({ badge: x })} className="w-full rounded-2xl text-center transition active:scale-95">
                <Medal badge={x} className="mx-auto size-20" /><span className="mt-1 block text-sm font-bold leading-tight">{x.name}</span><span className="block text-xs text-muted">{when(x.date)}</span>
              </button></li>
            ))}</ul>
          : <><p className="mt-2 text-sm">Your first badge comes with your first workout.</p><LinkButton to="/workout" size="sm" className="mt-3">Go to my workout</LinkButton></>}
      </Card>
      <div id="not-yet" className="scroll-mt-4 space-y-4">
        <div><h2 className="text-lg font-bold">Not earned yet</h2><p className="text-sm text-muted">What is still ahead, and how to get each one. Rest days and weeks off take nothing away.</p></div>
        {book.ahead.map((g) => {
          const group = <Group key={g.id} g={g} onOpen={(ahead) => setOpen({ ahead })} />
          // the names Help finds them by
          return g.id === 'stronger' ? <div key={g.id} data-help="gains">{group}</div> : g.id === 'holidays' ? <div key={g.id} data-help="holiday-badges">{group}</div> : group
        })}
      </div>
      {open?.badge && <BadgeSheet badge={open.badge} text={open.badge.text} note={`Earned ${when(open.badge.date)}`} onClose={() => setOpen(undefined)} />}
      {open?.ahead && <BadgeSheet badge={open.ahead} locked text={open.ahead.how} note={open.ahead.left} onClose={() => setOpen(undefined)} />}
    </>
  )
}

const FIRST = 2
/** The next ones of a kind. The rest opens with one tap, so nobody has to scroll far. */
function Group({ g, onOpen }: { g: AheadGroup; onOpen: (b: Ahead) => void }) {
  const [all, setAll] = useState(false), more = g.list.length - FIRST
  return (
    <Card>
      <h3 className="font-bold">{g.title}</h3>
      {g.id === 'holidays' && <p className="mt-1 text-sm text-muted">Only if you feel like it: a day off with your family is just as good.</p>}
      <ul aria-label={`${g.title}, not earned yet`} className="divide-y divide-line">{(all ? g.list : g.list.slice(0, FIRST)).map((x) => (
        <li key={x.id}><button type="button" onClick={() => onOpen(x)} className="flex w-full items-center gap-3 py-3 text-left">
          <Medal badge={x} locked className="size-16" />
          <span className="min-w-0 flex-1"><span className="block font-bold leading-tight">{x.name}</span><span className="block text-sm text-muted">{x.how}</span>{x.left && <span className="block text-sm font-semibold text-accent">{x.left}</span>}</span>
        </button></li>
      ))}</ul>
      {more > 0 && <Button size="sm" variant="secondary" aria-expanded={all} onClick={() => setAll(!all)}>{all ? 'Show fewer' : `Show ${more} more`}<span className="sr-only"> in {g.title}</span></Button>}
    </Card>
  )
}

/** Every badge on one road, made one section at a time. */
function MyRoad() {
  const b = useBadges(), start = startDate(b.source), done = useStore((s) => s.done), days = useStore((s) => s.profile.daysPerWeek)
  const list = sections(b.source, b.today, days), now = list[list.length - 1], before = list.slice(0, -1).reverse()
  return (
    <>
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
    </>
  )
}
