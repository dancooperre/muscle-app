import { dayTitle } from '../lib/plan'
import type { DayPlan } from '../lib/week'
import Icon from './Icon'
import { cx } from './ui'

/** What a day is, in words: the workout, cardio or a rest day. Never blank. */
export const dayWords = (d: DayPlan): string => (d.focus !== 'Rest' ? dayTitle(d) : d.cardio ? 'Cardio' : 'Rest day')

/** The whole week, Monday to Sunday, rest days included, all on screen at once. */
export default function WeekStrip({ days, selected, today, done, onPick }: { days: DayPlan[]; selected?: string; today: string; done?: (d: DayPlan) => boolean; onPick: (d: DayPlan) => void }) {
  return (
    <ol className="-mx-2 grid grid-cols-[repeat(auto-fit,minmax(2.05rem,1fr))] gap-1" aria-label="Week schedule">
      {days.map((d) => {
        const isToday = d.date === today, on = d.date === selected, lift = d.focus !== 'Rest', ok = !!done?.(d)
        return (
          <li key={d.date} className="min-w-0">
            <button onClick={() => onPick(d)} aria-pressed={on}
              className={cx('flex h-full min-h-[5.5rem] w-full flex-col items-center gap-1 rounded-2xl border px-0 py-2 text-xs transition active:scale-[.97]',
                on ? 'border-accent bg-accent/15' : 'border-line bg-surface2', isToday && !on && 'border-accent/50')}>
              <span className={cx('font-semibold', isToday ? 'text-accent' : 'text-muted')}>{d.name.slice(0, 3)}<span className="sr-only">{isToday ? ', today: ' : ': '}</span></span>
              <span className={cx('flex size-7 shrink-0 items-center justify-center rounded-full', lift || ok ? 'bg-accent text-accent-ink' : d.cardio ? 'border border-accent text-accent' : 'text-muted')}>
                <Icon name={ok ? 'check' : lift ? 'workout' : d.cardio ? 'flame' : 'moon'} size={14} />
              </span>
              <span className={cx('line-clamp-3 w-full text-center text-[0.625rem] min-[380px]:text-[0.6875rem] leading-tight [overflow-wrap:anywhere]', lift || ok ? 'font-semibold' : 'text-muted')}>{ok && !lift ? 'Workout' : dayWords(d)}</span>
              {(ok || d.busy) && <span className="sr-only">{ok ? ', done' : ''}{d.busy ? ', sport logged' : ''}</span>}
            </button>
          </li>
        )
      })}
    </ol>
  )
}
