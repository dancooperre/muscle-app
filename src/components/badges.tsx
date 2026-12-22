import { useMemo } from 'react'
import { getExercise } from '../data/exercises'
import { earned, story, timeTrack, workoutDates, workoutTrack, type Badge, type Track } from '../lib/milestones'
import { ymd } from '../lib/week'
import { fmtWeight } from '../lib/units'
import { useStore } from '../store'
import Icon from './Icon'
import { cx } from './ui'

/** Badges earned and how close the next ones are, the same everywhere. */
export function useBadges() {
  const { sessions, logs, weights, planner } = useStore()
  return useMemo(() => {
    const s = { sessions, logs, weights, planner }, today = ymd(new Date()), total = workoutDates(s).length
    return { source: s, today, total, list: earned(s, today), workouts: workoutTrack(total), time: timeTrack(s, today) }
  }, [sessions, logs, weights, planner])
}

const DISC = { small: 'size-12 text-sm', medium: 'size-14 text-base', big: 'size-[4.5rem] text-xl' }
/** A round badge. Bigger landmarks are bigger. */
export function Medal({ badge, large }: { badge: Pick<Badge, 'id' | 'kind' | 'size'>; large?: boolean }) {
  const n = Number(badge.id.split(':')[1])
  const label = badge.kind === 'best' ? '' : badge.kind === 'time' ? (n < 12 ? `${n}m` : `${n / 12}y`) : n >= 1000 ? `${n / 1000}k` : String(n)
  return (
    <span aria-hidden className={cx('inline-flex shrink-0 items-center justify-center rounded-full border-2 border-accent font-extrabold tabular-nums', badge.size === 'big' ? 'bg-accent text-accent-ink shadow-[var(--glow)]' : 'bg-accent/15 text-accent', large ? (badge.size === 'big' ? 'size-36 text-5xl' : 'size-24 text-3xl') : DISC[badge.size])}>
      {label || <Icon name="trophy" size={large ? 40 : 22} />}
    </span>
  )
}

const DOT = { small: 'size-3', medium: 'size-5', big: 'size-8' }
/** The line to the next badge. Big landmarks are big dots, small ones are small. */
export function TrackBar({ track, title }: { track: Track; title: string }) {
  return (
    <div>
      <p className="text-sm text-muted">{title}</p>
      <p className="font-bold">{track.name} <span className="text-sm font-semibold text-accent">{track.left}</span></p>
      <div role="img" aria-label={`Next badge: ${track.name}. ${track.left}.`} className="relative mt-2">
        <div className="absolute inset-x-0 top-[0.875rem] h-1.5 overflow-hidden rounded-full bg-surface2"><div className="h-full rounded-full bg-accent" style={{ width: `${track.at * 100}%` }} /></div>
        <div className="relative flex">
          {track.dots.map((d) => (
            <div key={d.name} className="min-w-0 flex-1">
              <div className="flex h-8 items-center justify-end"><span className={cx('translate-x-0 rounded-full border-2', DOT[d.size], d.got ? 'border-accent bg-accent' : 'border-muted bg-surface')} /></div>
              <p className={cx('text-right tabular-nums', d.size === 'big' ? 'text-sm font-extrabold' : 'text-xs', d.got ? 'text-accent' : d.size === 'big' ? 'text-text' : 'text-muted')}>{d.label}</p>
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
