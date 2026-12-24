import { useEffect, useMemo, useState } from 'react'
import { artFor, artUrl, nickFor } from '../data/badgeart'
import { getExercise } from '../data/exercises'
import { earned, story, timeTrack, workoutDates, workoutTrack, type Badge, type Track } from '../lib/milestones'
import { gainBadges } from '../lib/gains'
import { holidayBadges } from '../lib/holidaybadges'
import { ymd } from '../lib/week'
import { fmtWeight } from '../lib/units'
import { useStore } from '../store'
import { cx } from './ui'

/** Badges earned and how close the next ones are, the same everywhere. */
export function useBadges() {
  const { sessions, logs, weights, planner, typedMax } = useStore()
  return useMemo(() => {
    const s = { sessions, logs, weights, planner, typedMax }, today = ymd(new Date()), dates = workoutDates(s), total = dates.length
    return { source: s, today, total, list: earned(s, today), gains: gainBadges(s, today), holidays: holidayBadges(dates, today), workouts: workoutTrack(total), time: timeTrack(s, today) }
  }, [sessions, logs, weights, planner, typedMax])
}

const PIC = { small: 'size-12', medium: 'size-14', big: 'size-20' }
/** A badge. Bigger landmarks are bigger. Big ones on their own page move when they are unlocked. */
export function Medal({ badge, large, locked, className }: { badge: Pick<Badge, 'id' | 'kind' | 'size'>; large?: boolean; locked?: boolean; className?: string }) {
  const file = artFor(badge.id), size = className ?? (large ? (badge.size === 'big' ? 'size-64' : 'size-44') : PIC[badge.size])
  if (file && large) return <Unlock file={file} className={size} />
  if (file) return <img src={artUrl(file, locked)} alt="" className={cx('shrink-0', size)} loading="lazy" decoding="async" />
  const n = Number(badge.id.split(':')[1])
  const label = badge.kind === 'time' ? `${n / 12}y` : n >= 1000 ? `${n / 1000}k` : String(n)
  return <span aria-hidden className={cx('inline-flex shrink-0 items-center justify-center rounded-full border-2 font-extrabold tabular-nums', size, locked ? 'border-line bg-surface2 text-muted' : 'border-accent bg-accent/15 text-accent')}>{label}</span>
}
/** The badge opens its wings and drops its crown. It is our own file, put in the page so its parts can move. */
function Unlock({ file, className }: { file: string; className: string }) {
  const [svg, setSvg] = useState('')
  useEffect(() => {
    let on = true
    fetch(artUrl(file)).then((r) => (r.ok ? r.text() : '')).then((t) => { if (on && t.startsWith('<svg')) setSvg(t) }).catch(() => undefined)
    return () => { on = false }
  }, [file])
  return svg ? <span aria-hidden className={cx('unlock mx-auto block', className)} dangerouslySetInnerHTML={{ __html: svg }} /> : <img src={artUrl(file)} alt="" className={cx('mx-auto', className)} />
}

const MARK = { small: 'size-9', medium: 'size-10', big: 'size-14' }
/** The road to the next badge. The bar fills up to where they are, and big landmarks stand out. */
export function TrackBar({ track, title }: { track: Track; title: string }) {
  const next = track.dots.findIndex((d) => !d.got), goal = track.dots[next]
  return (
    <div>
      <div className="flex items-center gap-3">
        <Medal badge={{ id: goal.id, kind: goal.id.startsWith('time') ? 'time' : 'workouts', size: goal.size }} locked className="size-16" />
        <div className="min-w-0 flex-1">
          <p className="text-sm text-muted">{title}</p>
          <p className="text-lg font-extrabold leading-tight">{track.name}{nickFor(goal.id) && <span className="block text-sm font-semibold text-muted">{nickFor(goal.id)}</span>}</p>
          <p className="text-sm font-semibold text-accent">{track.left}</p>
        </div>
      </div>
      <div role="img" aria-label={`Next badge: ${track.name}. ${track.left}.`} className="relative mt-2">
        <div className="absolute inset-x-0 top-[1.375rem] h-3 overflow-hidden rounded-full bg-surface2 shadow-[inset_0_0_0_1px_var(--color-line)]"><div className="road-fill h-full min-w-3 rounded-full" style={{ width: `${track.at * 100}%` }} /></div>
        <div className="relative flex">
          {track.dots.map((d, k) => (
            <div key={d.name} className="flex min-w-0 flex-1 flex-col items-end">
              <div className="flex h-14 items-center"><Medal badge={{ id: d.id, kind: 'workouts', size: d.size }} locked={!d.got} className={cx(MARK[d.size], k === next && 'next-mark')} /></div>
              <p className={cx('text-center tabular-nums', d.size === 'big' ? 'min-w-14' : d.size === 'medium' ? 'min-w-10' : 'min-w-9', d.size === 'big' ? 'text-sm font-extrabold' : 'text-xs font-semibold', d.got || k === next ? 'text-accent' : d.size === 'big' ? 'text-text' : 'text-muted')}>{d.label}</p>
            </div>
          ))}
        </div>
      </div>
    </div>
  )
}

/** What happened up to a time badge: workouts, the favourite exercise and the lifts that grew. */
export function StoryLines({ from, to }: { from: string; to: string }) {
  const { sessions, logs, units } = useStore()
  const s = useMemo(() => story({ sessions, logs }, from, to), [sessions, logs, from, to])
  return (
    <ul className="space-y-1.5 text-sm">
      <li><b>{s.workouts}</b> {s.workouts === 1 ? 'workout' : 'workouts'} done</li>
      {s.favourite && <li>Your most trained exercise: <b>{getExercise(s.favourite).name}</b></li>}
      {s.lifts.map((l) => <li key={l.exId}>{getExercise(l.exId).name}: {fmtWeight(l.first.kg, units)} to <b>{fmtWeight(l.best.kg, units)}</b></li>)}
    </ul>
  )
}
