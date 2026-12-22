import type { Clock } from '../lib/gym'
import { ProgressBar, cx } from './ui'
import Icon from './Icon'

const WORD: Record<Clock['kind'], string> = { rest: 'REST', move: 'MOVE', work: 'WORK', ready: 'GET READY' }
export const mmss = (sec: number) => `${Math.floor(sec / 60)}:${String(sec % 60).padStart(2, '0')}`

/** A colour for each state, always with its word. */
const LOOK: Record<Clock['kind'], string> = {
  rest: 'border-2 border-dashed border-text/40 bg-surface2 text-text', move: 'border-2 border-accent bg-surface2 text-accent',
  ready: 'border-2 border-accent bg-surface2 text-accent', work: 'border-2 border-accent bg-accent text-accent-ink',
}
/** The one big sign with the clock: rest, move, get ready or work. `small` leaves room for everyone's role. */
export default function GymClock({ kind, sec, total, paused, small, word }: { kind: Clock['kind']; sec: number; total: number; paused: boolean; small?: boolean; word?: string }) {
  return (
    <div role="timer" aria-live="off" className={cx('rounded-3xl text-center', small ? 'flex flex-wrap items-center justify-between gap-x-3 px-4 py-2' : 'p-4', LOOK[kind])}>
      <p className="flex items-center justify-center gap-2 text-sm font-extrabold tracking-[0.3em]"><Icon name="clock" size={18} />{word ?? WORD[kind]}{paused ? ' · PAUSED' : ''}</p>
      <p className={cx('font-extrabold tabular-nums', small ? 'text-5xl' : 'text-7xl')}>{mmss(sec)}</p>
      <div className={cx('w-full rounded-full', small ? 'mt-1' : 'mt-2', kind === 'work' && 'bg-bg p-0.5')}><ProgressBar value={Math.max(0, total - sec)} max={Math.max(1, total)} label="Clock progress" /></div>
    </div>
  )
}
